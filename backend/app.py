from flask import Flask, request, jsonify, send_file
from flask_cors import CORS
from flask_jwt_extended import JWTManager, create_access_token, jwt_required, get_jwt_identity
from werkzeug.security import generate_password_hash, check_password_hash
from PIL import Image
import os
import json
import io
import random
import string
import uuid

app = Flask(__name__)
CORS(app)
app.config['JWT_SECRET_KEY'] = os.environ.get('JWT_SECRET_KEY', 'alingai-dev-secret-change-in-prod')
jwt = JWTManager(app)

UPLOAD_FOLDER = 'uploads'
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER

DATA_FILE = 'data.json'

# ─── Persistence ─────────────────────────────────────────────────────────────

def _load():
    if os.path.exists(DATA_FILE):
        try:
            with open(DATA_FILE, 'r') as f:
                return json.load(f)
        except Exception:
            pass
    return {'users': {}, 'patients': {}, 'plans': {}}

def _save():
    with open(DATA_FILE, 'w') as f:
        json.dump({'users': users, 'patients': patients, 'plans': plans}, f, indent=2)

_data = _load()
users = _data['users']
patients = _data['patients']
plans = _data['plans']

# ─── Anthropic client ─────────────────────────────────────────────────────────

try:
    import anthropic
    _anthropic = anthropic.Anthropic(api_key=os.environ.get('ANTHROPIC_API_KEY'))
    AI_ENABLED = True
except Exception:
    _anthropic = None
    AI_ENABLED = False

def _call_claude(system: str, messages: list, max_tokens: int = 1024) -> str:
    if not AI_ENABLED:
        return "AI assistant is not configured. Set ANTHROPIC_API_KEY to enable AI features."
    resp = _anthropic.messages.create(
        model="claude-sonnet-4-6",
        max_tokens=max_tokens,
        system=system,
        messages=messages,
    )
    return resp.content[0].text

# ─── Helpers ──────────────────────────────────────────────────────────────────

SAFE_MOVEMENT_MAX_MM = 0.25
SAFE_ROTATION_MAX_DEG = 2.5

def clamp(value, lo, hi):
    return max(lo, min(value, hi))

def fdi_notation(index: int) -> str:
    brackets = [11, 12, 13, 14, 15, 16, 17, 18, 21, 22, 23, 24, 25, 26, 27, 28]
    return str(brackets[index % len(brackets)])

def _gen_code(length=6):
    return ''.join(random.choices(string.digits, k=length))

# ─── Auth ─────────────────────────────────────────────────────────────────────

@app.route('/auth/signup', methods=['POST'])
def signup():
    data = request.get_json()
    account_type = data.get('account_type')
    email = data.get('email', '').lower().strip()
    password = data.get('password')

    if not email or not password:
        return jsonify({'message': 'Email and password required'}), 400
    if email in users:
        return jsonify({'message': 'User already exists'}), 400

    verification_code = _gen_code()
    user_data = {
        'account_type': account_type,
        'email': email,
        'password': generate_password_hash(password),
        'email_verified': False,
        'verification_code': verification_code,
    }

    if account_type == 'orthodontist':
        user_data.update({
            'name': data.get('name'),
            'qualifications': data.get('qualifications'),
            'license_number': data.get('license_number'),
        })
    elif account_type == 'clinic':
        user_data.update({
            'clinic_name': data.get('clinic_name'),
            'address': data.get('address'),
            'contact_email': data.get('contact_email'),
            'contact_phone': data.get('contact_phone'),
        })

    users[email] = user_data
    _save()

    access_token = create_access_token(identity=email)
    return jsonify({
        'access_token': access_token,
        'email_verified': False,
        'verification_code': verification_code,
        'message': f'Account created. Verification code: {verification_code}',
    }), 201


@app.route('/auth/verify-email', methods=['POST'])
def verify_email():
    data = request.get_json()
    email = data.get('email', '').lower().strip()
    code = data.get('code', '').strip()

    user = users.get(email)
    if not user:
        return jsonify({'message': 'User not found'}), 404
    if user.get('email_verified'):
        return jsonify({'message': 'Already verified'}), 200
    if user.get('verification_code') != code:
        return jsonify({'message': 'Invalid verification code'}), 400

    users[email]['email_verified'] = True
    users[email].pop('verification_code', None)
    _save()
    return jsonify({'message': 'Email verified successfully'})


@app.route('/auth/login', methods=['POST'])
def login():
    data = request.get_json()
    email = data.get('email', '').lower().strip()
    password = data.get('password')

    user = users.get(email)
    if not user or not check_password_hash(user['password'], password):
        return jsonify({'message': 'Invalid credentials'}), 401

    access_token = create_access_token(identity=email)
    return jsonify({
        'access_token': access_token,
        'email_verified': user.get('email_verified', False),
        'account_type': user.get('account_type'),
        'name': user.get('name') or user.get('clinic_name'),
    })


@app.route('/auth/me', methods=['GET'])
@jwt_required()
def me():
    email = get_jwt_identity()
    user = users.get(email)
    if not user:
        return jsonify({'error': 'Not found'}), 404
    safe = {k: v for k, v in user.items() if k not in ('password', 'verification_code')}
    return jsonify(safe)

# ─── Teeth analysis (mock + AI description) ───────────────────────────────────

def _mock_analysis():
    teeth_positions = [
        {
            'label': fdi_notation(i),
            'x': 100 + i * 20,
            'y': 180 + ((i % 2) * 10),
            'z': (i % 3) * 5,
            'root_alignment': 'normal',
            'arch': 'upper' if i < 8 else 'lower',
        }
        for i in range(16)
    ]
    predicted_movements = [
        {
            'stage': i + 1,
            'movements': [
                {
                    'tooth': fdi_notation(j),
                    'translation_mm': [
                        round(clamp(0.12 + (j % 3) * 0.05 + i * 0.01, -SAFE_MOVEMENT_MAX_MM, SAFE_MOVEMENT_MAX_MM), 2),
                        round(clamp(0.08 - (j % 2) * 0.03 + i * 0.005, -SAFE_MOVEMENT_MAX_MM, SAFE_MOVEMENT_MAX_MM), 2),
                        round(clamp(0.05 + (j + i) % 4 * 0.03, -SAFE_MOVEMENT_MAX_MM, SAFE_MOVEMENT_MAX_MM), 2),
                    ],
                    'rotation_deg': [round((j % 3) * 0.4 + i * 0.1, 2), 0, 0],
                    'intrusion_mm': round(0.02 + (j % 2) * 0.01, 3),
                    'extrusion_mm': round(0.01 + (j + 1) % 3 * 0.01, 3),
                }
                for j in range(16)
            ],
        }
        for i in range(8)
    ]
    return {
        'teeth_positions': teeth_positions,
        'predicted_movements': predicted_movements,
        'alignment_summary': {
            'crowding': 'Moderate crowding',
            'spacing': 'Minimal spacing',
            'overbite': '2.5mm',
            'overjet': '3.0mm',
            'crossbite': 'Right posterior crossbite',
            'arch_form': 'U-shaped',
        },
        'anomalies': ['Mild rotation on 11', 'Missing 28', 'Asymmetry in lower arch'],
    }


def analyze_teeth(image_path, notes=''):
    try:
        img = Image.open(image_path)
        img.verify()
    except Exception:
        pass

    analysis = _mock_analysis()

    if AI_ENABLED and notes:
        try:
            ai_summary = _call_claude(
                system="You are an expert orthodontist AI. Provide a brief clinical analysis summary.",
                messages=[{
                    'role': 'user',
                    'content': (
                        f"Clinical notes from orthodontist: {notes}\n"
                        f"Detected alignment data: {json.dumps(analysis['alignment_summary'])}\n"
                        f"Detected anomalies: {', '.join(analysis['anomalies'])}\n\n"
                        "Provide a 2-3 sentence clinical interpretation of this case for the orthodontist."
                    ),
                }],
                max_tokens=256,
            )
            analysis['ai_interpretation'] = ai_summary
        except Exception as e:
            analysis['ai_interpretation'] = f"AI interpretation unavailable: {e}"

    return analysis

# ─── Plan helpers ─────────────────────────────────────────────────────────────

def validate_plan_stages(stages):
    flags = []
    for stage in stages:
        for move in stage.get('movements', []):
            if abs(move.get('intrusion_mm', 0)) > SAFE_MOVEMENT_MAX_MM:
                flags.append(f"High intrusion on tooth {move.get('tooth')} in stage {stage['stage']}")
            if abs(move.get('extrusion_mm', 0)) > SAFE_MOVEMENT_MAX_MM:
                flags.append(f"High extrusion on tooth {move.get('tooth')} in stage {stage['stage']}")
            rotation = sum(abs(v) for v in move.get('rotation_deg', [0, 0, 0]))
            if rotation > SAFE_ROTATION_MAX_DEG:
                flags.append(f"Large rotation on tooth {move.get('tooth')} in stage {stage['stage']}")
            translation = sum(abs(v) for v in move.get('translation_mm', [0, 0, 0]))
            if translation > SAFE_MOVEMENT_MAX_MM * 3:
                flags.append(f"Aggressive translation for tooth {move.get('tooth')} in stage {stage['stage']}")
    return list(dict.fromkeys(flags))


def build_treatment_plan(analysis, treatment_plan=None):
    if treatment_plan and treatment_plan.get('stages'):
        stages = treatment_plan['stages']
    else:
        stages = [
            {'stage': s['stage'], 'treatment_type': 'aligners', 'movements': s['movements']}
            for s in analysis['predicted_movements']
        ]

    normalized = []
    for stage in stages:
        norm_moves = []
        for move in stage.get('movements', []):
            norm_moves.append({
                'tooth': move.get('tooth'),
                'translation_mm': move.get('translation_mm', [0, 0, 0]),
                'rotation_deg': move.get('rotation_deg', [0, 0, 0]),
                'intrusion_mm': move.get('intrusion_mm', 0),
                'extrusion_mm': move.get('extrusion_mm', 0),
                'notes': move.get('notes', ''),
            })
        active = [
            m['tooth'] for m in norm_moves
            if sum(abs(x) for x in m['translation_mm']) > 0.05
            or abs(m['intrusion_mm']) > 0.02
            or abs(m['extrusion_mm']) > 0.02
        ]
        normalized.append({
            'stage': stage['stage'],
            'treatment_type': stage.get('treatment_type', 'aligners'),
            'movements': norm_moves,
            'active_teeth': active,
            'aligner': f"Aligner {stage['stage']:02d}",
        })

    return {
        'initial_state': {
            'teeth_count': len(analysis['teeth_positions']),
            'arch_form': analysis['alignment_summary']['arch_form'],
        },
        'stages': normalized,
        'final_state': {
            'target_arch_form': 'Ideal U-shaped alignment',
            'expected_duration_months': 16,
        },
    }


def generate_plan(analysis, treatment_plan=None):
    plan = build_treatment_plan(analysis, treatment_plan)
    flags = validate_plan_stages(plan['stages'])
    suggestions = []
    if flags:
        suggestions.append('Review flagged movements for safety and possible root control adjustments.')
    else:
        suggestions.append('Treatment plan is within normal safe movement limits.')
    return {
        'plan': plan,
        'flags': flags,
        'suggestions': suggestions,
        'summary': {
            'stage_count': len(plan['stages']),
            'treatment_type': plan['stages'][0]['treatment_type'] if plan['stages'] else 'aligners',
            'estimated_duration_months': plan['final_state']['expected_duration_months'],
        },
    }

# ─── Patient routes ───────────────────────────────────────────────────────────

@app.route('/api/upload', methods=['POST'])
def upload():
    files = request.files.getlist('files')
    patient_id = request.form.get('patient_id', '').strip()
    inputs_raw = request.form.get('inputs', '{}')
    patient_name = request.form.get('patient_name', '')
    patient_age = request.form.get('patient_age', '')
    patient_notes = request.form.get('patient_notes', '')

    if not patient_id:
        return jsonify({'error': 'Patient ID is required'}), 400

    try:
        inputs = json.loads(inputs_raw)
    except json.JSONDecodeError:
        inputs = {'notes': inputs_raw}

    if patient_name:
        inputs['name'] = patient_name
    if patient_age:
        inputs['age'] = patient_age
    if patient_notes:
        inputs['notes'] = patient_notes

    saved_files = []
    for file in files:
        if file.filename:
            safe_name = f"{patient_id}_{file.filename}"
            path = os.path.join(app.config['UPLOAD_FOLDER'], safe_name)
            file.save(path)
            saved_files.append(path)

    patients[patient_id] = patients.get(patient_id, {})
    patients[patient_id].update({'id': patient_id, 'files': saved_files, 'inputs': inputs})
    _save()
    return jsonify({'message': 'Uploaded successfully', 'patient_id': patient_id})


@app.route('/api/analyze/<patient_id>', methods=['POST'])
def analyze(patient_id):
    if patient_id not in patients:
        return jsonify({'error': 'Patient not found'}), 404

    patient = patients[patient_id]
    notes = patient.get('inputs', {}).get('notes', '')

    image_path = next((f for f in patient.get('files', []) if not f.endswith('.stl')), None)
    if not image_path:
        if not patient.get('files'):
            return jsonify({'error': 'No files uploaded'}), 400
        image_path = patient['files'][0]

    analysis = analyze_teeth(image_path, notes)
    patients[patient_id]['analysis'] = analysis
    _save()
    return jsonify(analysis)


@app.route('/api/diagnosis/<patient_id>', methods=['GET'])
def diagnosis(patient_id):
    if patient_id not in patients:
        return jsonify({'error': 'Patient not found'}), 404
    if 'analysis' not in patients[patient_id]:
        return jsonify({'error': 'Analysis not performed yet'}), 400

    analysis = patients[patient_id]['analysis']
    rec = 'aligners' if analysis['alignment_summary']['arch_form'] == 'U-shaped' else 'braces'

    reasoning = (
        'Clear aligners offer better aesthetics for a U-shaped arch with moderate crowding, '
        'while braces remain ideal for complex root control.'
    )

    if AI_ENABLED:
        try:
            reasoning = _call_claude(
                system="You are an expert orthodontist. Provide clear clinical reasoning for treatment recommendations.",
                messages=[{
                    'role': 'user',
                    'content': (
                        f"Patient analysis:\n{json.dumps(analysis['alignment_summary'], indent=2)}\n"
                        f"Anomalies: {', '.join(analysis.get('anomalies', []))}\n"
                        f"Recommended treatment: {rec}\n\n"
                        "In 2-3 sentences, explain the clinical reasoning behind this recommendation to the orthodontist."
                    ),
                }],
                max_tokens=300,
            )
        except Exception:
            pass

    return jsonify({
        'patient_id': patient_id,
        'teeth_count': len(analysis['teeth_positions']),
        'crowding': analysis['alignment_summary']['crowding'],
        'overbite': analysis['alignment_summary']['overbite'],
        'overjet': analysis['alignment_summary']['overjet'],
        'crossbite': analysis['alignment_summary']['crossbite'],
        'arch_form': analysis['alignment_summary']['arch_form'],
        'anomalies': analysis.get('anomalies', []),
        'recommended_option': rec,
        'reasoning': reasoning,
        'duration_estimate': '12-16 months',
        'cost_range': '$4,500 – $7,500',
        'ai_interpretation': analysis.get('ai_interpretation', ''),
    })


@app.route('/api/simulate/<patient_id>', methods=['GET'])
def simulate(patient_id):
    option = request.args.get('option', 'aligners')
    stage = int(request.args.get('stage', 1))

    if patient_id not in patients:
        return jsonify({'error': 'Patient not found'}), 404

    patient = patients[patient_id]
    if 'analysis' not in patient:
        return jsonify({'error': 'Analysis not performed yet'}), 400

    plan_record = plans.get(patient.get('plan_id', ''))
    plan_data = plan_record['plan'] if plan_record else generate_plan(patient['analysis'])['plan']
    stages = plan_data['stages']
    target = next((s for s in stages if s['stage'] == stage), stages[0] if stages else None)

    movement_vectors = [
        {
            'tooth': m['tooth'],
            'vector': m['translation_mm'],
            'rotation_deg': m['rotation_deg'],
        }
        for m in target['movements']
    ] if target else []

    return jsonify({
        'patient_id': patient_id,
        'option': option,
        'stage': stage,
        'treatment_type': target['treatment_type'] if target else option,
        'movement_vectors': movement_vectors,
        'active_teeth': target['active_teeth'] if target else [],
        'progression': [
            {'stage': s['stage'], 'treatment_type': s['treatment_type'], 'active_teeth': s['active_teeth']}
            for s in stages
        ],
        'flags': plan_record.get('flags', []) if plan_record else [],
        'suggestions': plan_record.get('suggestions', []) if plan_record else [],
    })


@app.route('/api/export/<patient_id>', methods=['GET'])
def export_model(patient_id):
    option = request.args.get('option', 'aligners')
    fmt = request.args.get('format', 'stl')

    if patient_id not in patients:
        return jsonify({'error': 'Patient not found'}), 404

    content = f'# AlingAI {option} model export for {patient_id}\n# Format: {fmt}\n'
    buf = io.BytesIO(content.encode('utf-8'))
    buf.seek(0)
    return send_file(buf, as_attachment=True, download_name=f'{option}_{patient_id}.{fmt}', mimetype='application/octet-stream')

# ─── Plan routes ──────────────────────────────────────────────────────────────

@app.route('/api/generate_plan/<patient_id>', methods=['POST'])
def generate_plan_route(patient_id):
    if patient_id not in patients:
        return jsonify({'error': 'Patient not found'}), 404

    patient = patients[patient_id]
    if 'analysis' not in patient:
        return jsonify({'error': 'Analysis not done'}), 400

    body = request.get_json(silent=True) or {}
    result = generate_plan(patient['analysis'], body.get('treatment_plan'))

    plan_id = f'plan_{patient_id}'
    plans[plan_id] = {
        'id': plan_id,
        'patient_id': patient_id,
        'plan': result['plan'],
        'flags': result['flags'],
        'suggestions': result['suggestions'],
        'approved': False,
        'ai_generated': False,
    }
    patients[patient_id]['plan_id'] = plan_id
    _save()
    return jsonify({'plan_id': plan_id, **result})


@app.route('/api/ai-generate-plan/<patient_id>', methods=['POST'])
def ai_generate_plan(patient_id):
    if patient_id not in patients:
        return jsonify({'error': 'Patient not found'}), 404

    patient = patients[patient_id]
    if 'analysis' not in patient:
        return jsonify({'error': 'Run analysis first'}), 400

    body = request.get_json(silent=True) or {}
    extra_notes = body.get('notes', '')
    analysis = patient['analysis']
    summary = analysis['alignment_summary']
    anomalies = analysis.get('anomalies', [])

    if not AI_ENABLED:
        result = generate_plan(analysis)
        plan_id = f'plan_{patient_id}'
        plans[plan_id] = {
            'id': plan_id, 'patient_id': patient_id,
            'plan': result['plan'], 'flags': result['flags'],
            'suggestions': result['suggestions'], 'approved': False, 'ai_generated': False,
        }
        patients[patient_id]['plan_id'] = plan_id
        _save()
        return jsonify({'plan_id': plan_id, 'ai_narrative': 'AI not configured.', **result})

    prompt = f"""You are an expert orthodontist creating a detailed treatment plan.

Patient analysis:
- Crowding: {summary.get('crowding')}
- Overbite: {summary.get('overbite')}
- Overjet: {summary.get('overjet')}
- Crossbite: {summary.get('crossbite')}
- Arch form: {summary.get('arch_form')}
- Anomalies: {', '.join(anomalies)}
- Additional notes: {extra_notes or 'None'}

Generate a structured orthodontic treatment plan. Return a JSON object with this exact structure:
{{
  "narrative": "2-3 sentence overview of the treatment approach",
  "treatment_type": "aligners" or "braces",
  "estimated_duration_months": number,
  "stages": [
    {{
      "stage": 1,
      "focus": "brief description of this stage goal",
      "key_movements": ["description of main tooth movements"]
    }}
  ],
  "clinical_notes": ["important clinical considerations"]
}}

Include 6-8 stages. Keep each stage focus clinically meaningful."""

    try:
        ai_text = _call_claude(
            system="You are an expert orthodontist AI. Return only valid JSON, no markdown.",
            messages=[{'role': 'user', 'content': prompt}],
            max_tokens=2048,
        )

        ai_text = ai_text.strip()
        if ai_text.startswith('```'):
            ai_text = ai_text.split('```')[1]
            if ai_text.startswith('json'):
                ai_text = ai_text[4:]
        ai_plan = json.loads(ai_text)
    except Exception as e:
        ai_plan = {'narrative': f'AI plan generation error: {e}', 'stages': []}

    base_result = generate_plan(analysis)
    base_stages = base_result['plan']['stages']

    for i, stage in enumerate(base_stages):
        if i < len(ai_plan.get('stages', [])):
            ai_stage = ai_plan['stages'][i]
            stage['focus'] = ai_stage.get('focus', '')
            stage['key_movements_desc'] = ai_stage.get('key_movements', [])

    plan_id = f'plan_{patient_id}'
    plans[plan_id] = {
        'id': plan_id,
        'patient_id': patient_id,
        'plan': base_result['plan'],
        'flags': base_result['flags'],
        'suggestions': base_result['suggestions'],
        'approved': False,
        'ai_generated': True,
        'ai_narrative': ai_plan.get('narrative', ''),
        'clinical_notes': ai_plan.get('clinical_notes', []),
        'treatment_type': ai_plan.get('treatment_type', 'aligners'),
        'estimated_duration_months': ai_plan.get('estimated_duration_months', 16),
    }
    patients[patient_id]['plan_id'] = plan_id
    _save()

    return jsonify({
        'plan_id': plan_id,
        'ai_narrative': ai_plan.get('narrative', ''),
        'clinical_notes': ai_plan.get('clinical_notes', []),
        **base_result,
    })


@app.route('/api/plans', methods=['GET'])
def get_plans():
    return jsonify([data for data in plans.values()])


@app.route('/api/plan/<plan_id>', methods=['GET'])
def get_plan(plan_id):
    plan = plans.get(plan_id)
    if not plan:
        return jsonify({'error': 'Plan not found'}), 404
    return jsonify(plan)


@app.route('/api/plan/<plan_id>/edit', methods=['PUT'])
def edit_plan(plan_id):
    if plan_id not in plans:
        return jsonify({'error': 'Plan not found'}), 404

    body = request.get_json()
    if not body:
        return jsonify({'error': 'No data provided'}), 400

    plan = plans[plan_id]

    if 'stages' in body:
        plan['plan']['stages'] = body['stages']
        plan['flags'] = validate_plan_stages(body['stages'])
        if plan['flags']:
            plan['suggestions'] = ['Review flagged movements for safety.']
        else:
            plan['suggestions'] = ['Plan is within safe movement limits.']

    if 'notes' in body:
        plan['editor_notes'] = body['notes']

    plan['approved'] = False
    _save()
    return jsonify({'message': 'Plan updated', 'flags': plan['flags'], 'suggestions': plan['suggestions']})


@app.route('/api/plan/<plan_id>/suggest', methods=['GET'])
def ai_suggest(plan_id):
    if plan_id not in plans:
        return jsonify({'error': 'Plan not found'}), 404

    plan = plans[plan_id]
    flags = plan.get('flags', [])
    stage_count = len(plan['plan'].get('stages', []))
    narrative = plan.get('ai_narrative', '')

    if not AI_ENABLED:
        return jsonify({'suggestions': plan.get('suggestions', []), 'ai_enabled': False})

    try:
        prompt = (
            f"Orthodontic treatment plan review:\n"
            f"- Stages: {stage_count}\n"
            f"- Current AI narrative: {narrative or 'N/A'}\n"
            f"- Safety flags: {flags or 'None'}\n\n"
            "Provide 3-5 specific clinical suggestions to improve or optimize this plan. "
            "Focus on clinical safety, patient comfort, and treatment efficiency. "
            "Return as a JSON array of strings."
        )
        ai_text = _call_claude(
            system="You are an expert orthodontist reviewing a treatment plan. Return only a JSON array of suggestion strings.",
            messages=[{'role': 'user', 'content': prompt}],
            max_tokens=512,
        )
        ai_text = ai_text.strip()
        if ai_text.startswith('```'):
            ai_text = ai_text.split('```')[1]
            if ai_text.startswith('json'):
                ai_text = ai_text[4:]
        suggestions = json.loads(ai_text)
    except Exception as e:
        suggestions = plan.get('suggestions', [f'AI suggestions unavailable: {e}'])

    return jsonify({'suggestions': suggestions, 'ai_enabled': True})


@app.route('/api/approve/<plan_id>', methods=['POST'])
def approve_plan(plan_id):
    if plan_id not in plans:
        return jsonify({'error': 'Plan not found'}), 404
    plans[plan_id]['approved'] = True
    _save()
    return jsonify({'message': 'Approved'})


@app.route('/api/progress/<patient_id>', methods=['GET'])
def get_progress(patient_id):
    patient = patients.get(patient_id)
    if not patient:
        return jsonify({'error': 'Patient not found'}), 404

    plan_id = patient.get('plan_id')
    plan = plans.get(plan_id)
    total = len(plan['plan']['stages']) if plan else 8
    current = patient.get('current_stage', 3)

    return jsonify({
        'current_stage': current,
        'total_stages': total,
        'completed': current >= total,
        'approved': plan.get('approved', False) if plan else False,
    })

# ─── AI Chat ──────────────────────────────────────────────────────────────────

@app.route('/api/chat', methods=['POST'])
def ai_chat():
    body = request.get_json()
    messages = body.get('messages', [])
    context = body.get('context', {})

    system = (
        "You are AlingAI, an advanced AI assistant embedded in an orthodontic treatment planning platform. "
        "You help orthodontists with clinical decision-making, treatment planning, case analysis, and understanding AI-generated recommendations. "
        "Be concise, clinically accurate, and professional. "
        "When discussing tooth movements, use FDI notation. "
        "Always remind users that AI suggestions are decision-support tools and the orthodontist has final clinical responsibility."
    )

    patient_id = context.get('patientId')
    if patient_id and patient_id in patients:
        patient = patients[patient_id]
        system += f"\n\nCurrent patient in context: {patient_id}"
        inputs = patient.get('inputs', {})
        if inputs.get('name'):
            system += f" (Name: {inputs['name']}, Age: {inputs.get('age', 'N/A')})"
        if 'analysis' in patient:
            system += f"\nAnalysis summary: {json.dumps(patient['analysis']['alignment_summary'])}"
            system += f"\nAnomalies: {', '.join(patient['analysis'].get('anomalies', []))}"

    plan_id = context.get('planId')
    if plan_id and plan_id in plans:
        plan = plans[plan_id]
        system += f"\nCurrent plan: {plan_id}, {len(plan['plan']['stages'])} stages, approved={plan['approved']}"
        if plan.get('flags'):
            system += f"\nSafety flags: {', '.join(plan['flags'])}"

    if not AI_ENABLED:
        return jsonify({
            'response': (
                "AI assistant is not configured. "
                "Please set the ANTHROPIC_API_KEY environment variable to enable AI features."
            )
        })

    try:
        claude_msgs = [
            {'role': m['role'], 'content': m['content']}
            for m in messages
            if m.get('role') in ('user', 'assistant') and m.get('content')
        ]
        response = _call_claude(system=system, messages=claude_msgs, max_tokens=1024)
        return jsonify({'response': response})
    except Exception as e:
        return jsonify({'error': str(e), 'response': 'Sorry, I encountered an error. Please try again.'}), 500

# ─── PDF Export ───────────────────────────────────────────────────────────────

@app.route('/api/export-pdf/<plan_id>', methods=['GET'])
def export_pdf(plan_id):
    plan = plans.get(plan_id)
    if not plan:
        return jsonify({'error': 'Plan not found'}), 404

    try:
        from reportlab.lib.pagesizes import letter
        from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
        from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
        from reportlab.lib import colors
        from reportlab.lib.units import inch

        buf = io.BytesIO()
        doc = SimpleDocTemplate(buf, pagesize=letter, topMargin=0.75*inch, bottomMargin=0.75*inch)
        styles = getSampleStyleSheet()
        title_style = ParagraphStyle('Title', parent=styles['Title'], textColor=colors.HexColor('#2d83ff'))
        story = []

        story.append(Paragraph("AlingAI Clinical Treatment Report", title_style))
        story.append(Spacer(1, 12))
        story.append(Paragraph(f"<b>Patient ID:</b> {plan['patient_id']}", styles['Normal']))
        story.append(Paragraph(f"<b>Plan ID:</b> {plan_id}", styles['Normal']))
        story.append(Paragraph(f"<b>Status:</b> {'Approved' if plan['approved'] else 'Pending Approval'}", styles['Normal']))
        story.append(Paragraph(f"<b>AI Generated:</b> {'Yes' if plan.get('ai_generated') else 'No'}", styles['Normal']))
        story.append(Spacer(1, 12))

        if plan.get('ai_narrative'):
            story.append(Paragraph("<b>AI Clinical Narrative</b>", styles['Heading2']))
            story.append(Paragraph(plan['ai_narrative'], styles['Normal']))
            story.append(Spacer(1, 8))

        if plan.get('clinical_notes'):
            story.append(Paragraph("<b>Clinical Notes</b>", styles['Heading2']))
            for note in plan['clinical_notes']:
                story.append(Paragraph(f"• {note}", styles['Normal']))
            story.append(Spacer(1, 8))

        story.append(Paragraph("<b>Treatment Stages</b>", styles['Heading2']))
        stages = plan['plan'].get('stages', [])
        for s in stages:
            story.append(Paragraph(f"<b>Stage {s['stage']}</b> — {s.get('aligner', '')} ({s.get('treatment_type', 'aligners')})", styles['Heading3']))
            if s.get('focus'):
                story.append(Paragraph(f"Focus: {s['focus']}", styles['Normal']))
            story.append(Paragraph(f"Active teeth: {', '.join(str(t) for t in s.get('active_teeth', [])) or 'None'}", styles['Normal']))
            story.append(Spacer(1, 6))

        if plan.get('flags'):
            story.append(Paragraph("<b>Safety Flags</b>", styles['Heading2']))
            for flag in plan['flags']:
                story.append(Paragraph(f"⚠ {flag}", styles['Normal']))

        doc.build(story)
        buf.seek(0)
        return send_file(
            buf, as_attachment=True,
            download_name=f'AlingAI_Report_{plan["patient_id"]}_{plan_id}.pdf',
            mimetype='application/pdf',
        )

    except ImportError:
        lines = [
            'AlingAI Clinical Treatment Report',
            '=' * 40,
            f'Patient ID: {plan["patient_id"]}',
            f'Plan ID: {plan_id}',
            f'Status: {"Approved" if plan["approved"] else "Pending Approval"}',
            '',
        ]
        if plan.get('ai_narrative'):
            lines += ['AI Narrative:', plan['ai_narrative'], '']
        lines += [f'Stage count: {len(plan["plan"].get("stages", []))}']
        for flag in plan.get('flags', []):
            lines.append(f'FLAG: {flag}')
        buf = io.BytesIO('\n'.join(lines).encode())
        buf.seek(0)
        return send_file(buf, as_attachment=True, download_name=f'AlingAI_Report_{plan_id}.txt', mimetype='text/plain')


if __name__ == '__main__':
    app.run(debug=True, port=5000)
