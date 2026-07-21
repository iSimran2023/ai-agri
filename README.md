# AI-Based Agricultural Market Price Prediction and Decision Support System

Full-stack scaffold: React (Vite) client, Express API, FastAPI ML service.

## Structure

```
AI-AGRI/
├── client/       React (Vite) + React Router + Material UI
├── server/       Express.js API, feature-based modules
└── ml-service/   FastAPI, placeholder prediction endpoint
```

## Getting Started

### Client
```
cd client
cp .env.example .env
npm install
npm run dev
```

### Server
```
cd server
cp .env.example .env   # set DB credentials
npm install
npm run dev
```

### ML Service
```
cd ml-service
cp .env.example .env
./venv/Scripts/activate   # Windows
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

## Notes

This scaffold contains no business logic — controllers, services, and the
prediction endpoint are placeholders to be implemented feature by feature.
