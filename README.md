# AlingAI

AlingAI is an AI-driven orthodontic treatment planning platform that generates aligner plans from patient data and supports clinician review, approval, and progress tracking.

## Features

- Upload patient photos, scans, and clinical inputs
- AI-powered teeth analysis and movement stage prediction
- Generate multi-stage aligner treatment plans
- Review and approve AI-created plans
- Track treatment progress visually

## Setup

### Frontend

1. Install Node.js
2. Run `npm install`
3. Run `npm run dev`
4. Visit [http://localhost:3000](http://localhost:3000)

### Backend

1. Install Python
2. Run `py -m pip install -r backend/requirements.txt`
3. Start the backend server with `py backend/app.py`
4. Backend API will run at `http://localhost:5000`

## Pages

- `/` - AlingAI home dashboard
- `/upload` - Upload patient data, analyze, and generate a plan
- `/plans` - View all generated plans
- `/plans/[plan_id]` - Review and approve a specific plan
- `/progress` - Track stage progress for a patient
- `/viewer` - Interactive 3D treatment simulation viewer
- `/diagnosis` - Detailed orthodontic diagnosis and treatment recommendations

## Notes

- The current backend uses mock AI logic and in-memory storage.
- Replace the placeholder analysis function with real AI model inference for production use.
- Keep the backend running while using the frontend.
