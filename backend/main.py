import asyncio
import base64
import json
import logging
import os
from collections import deque
from datetime import datetime
from enum import Enum
from typing import Dict, List, Optional, Tuple

import cv2
import mediapipe as mp
import numpy as np
import uvicorn
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("SuperVision")

class EngagementLevel(str, Enum):
    FOCUSED = "focused"
    CONFUSED = "confused"
    ALERT = "alert"
    NEUTRAL = "neutral"

class StudentMonitor:
    def __init__(self):
        self.gaze_away_start: Optional[datetime] = None
        self.gaze_away_threshold = 4.0
        self.engagement_history: deque = deque(maxlen=120)
        self.last_face_detected: Optional[datetime] = None
        self.multiple_faces_detected = False
        self.current_emotion = "Neutral"
        
        self.face_mesh = mp.solutions.face_mesh.FaceMesh(
            max_num_faces=1,
            refine_landmarks=True,
            min_detection_confidence=0.5,
            min_tracking_confidence=0.5
        )

    def calculate_gaze(self, landmarks, shape: Tuple[int, int, int]) -> Tuple[float, float]:
        h, w, _ = shape
        
        left_eye = np.array([
            (landmarks[33].x + landmarks[7].x) / 2,
            (landmarks[33].y + landmarks[7].y) / 2
        ]) * [w, h]
        
        right_eye = np.array([
            (landmarks[263].x + landmarks[249].x) / 2,
            (landmarks[263].y + landmarks[249].y) / 2
        ]) * [w, h]
        
        nose = np.array([landmarks[4].x, landmarks[4].y]) * [w, h]
        eye_center = (left_eye + right_eye) / 2
        gaze_vector = nose - eye_center
        
        return gaze_vector[0] / w, gaze_vector[1] / h

    def analyze_emotion(self, landmarks) -> str:
        mouth_top = landmarks[13].y
        mouth_bottom = landmarks[14].y
        mouth_left = landmarks[61].y
        mouth_right = landmarks[291].y
        
        eyebrow_left_inner = landmarks[107].y
        eyebrow_left_outer = landmarks[70].y
        eyebrow_right_inner = landmarks[336].y
        eyebrow_right_outer = landmarks[300].y
        
        nose_x = landmarks[4].x
        chin_x = landmarks[175].x
        forehead_x = landmarks[10].x
        
        mouth_open = abs(mouth_top - mouth_bottom)
        smile_curve = abs(mouth_left - mouth_right)
        
        brow_furrow_left = abs(eyebrow_left_inner - eyebrow_left_outer)
        brow_furrow_right = abs(eyebrow_right_inner - eyebrow_right_outer)
        avg_furrow = (brow_furrow_left + brow_furrow_right) / 2
        
        head_tilt = abs(nose_x - (chin_x + forehead_x) / 2)
        
        confusion_points = 0
        if avg_furrow > 0.008: confusion_points += 1
        if smile_curve < 0.01: confusion_points += 1
        if head_tilt > 0.02: confusion_points += 1
        
        if mouth_open > 0.02 and smile_curve > 0.015:
            return "Happy/Excited"
        elif confusion_points >= 2:
            return "Confused"
        return "Focused/Neutral"

    def process_frame(self, frame_b64: str) -> Optional[Dict]:
        try:
            nparr = np.frombuffer(base64.b64decode(frame_b64), np.uint8)
            frame = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
            if frame is None: return None
        except Exception:
            return None

        rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        results = self.face_mesh.process(rgb_frame)
        
        now = datetime.now()
        status = {
            "timestamp": now.isoformat(),
            "face_detected": False,
            "multiple_faces": False,
            "gaze_away": False,
            "emotion": "Neutral",
            "alert": None,
            "engagement_level": EngagementLevel.NEUTRAL.value
        }

        if results.multi_face_landmarks:
            num_faces = len(results.multi_face_landmarks)
            
            if num_faces > 1:
                self.multiple_faces_detected = True
                status.update({
                    "multiple_faces": True,
                    "alert": "Multiple faces detected",
                    "engagement_level": EngagementLevel.ALERT.value
                })
            else:
                self.multiple_faces_detected = False
                self.last_face_detected = now
                status["face_detected"] = True
                
                landmarks = results.multi_face_landmarks[0].landmark
                h_gaze, v_gaze = self.calculate_gaze(landmarks, frame.shape)
                
                if abs(h_gaze) > 0.15 or abs(v_gaze) > 0.15:
                    if not self.gaze_away_start:
                        self.gaze_away_start = now
                    elif (now - self.gaze_away_start).total_seconds() > self.gaze_away_threshold:
                        status.update({
                            "gaze_away": True,
                            "alert": "Student looking away",
                            "engagement_level": EngagementLevel.ALERT.value
                        })
                else:
                    self.gaze_away_start = None
                
                emotion = self.analyze_emotion(landmarks)
                self.current_emotion = emotion
                status["emotion"] = emotion
                
                if not status.get("alert"):
                    if emotion == "Confused":
                        status["engagement_level"] = EngagementLevel.CONFUSED.value
                    elif emotion == "Focused/Neutral":
                        status["engagement_level"] = EngagementLevel.FOCUSED.value

        else:
            if self.last_face_detected and (now - self.last_face_detected).total_seconds() > 2:
                status.update({
                    "alert": "No face detected",
                    "engagement_level": EngagementLevel.ALERT.value
                })
        
        self.engagement_history.append({
            "timestamp": now.isoformat(),
            "level": status["engagement_level"],
            "emotion": status["emotion"]
        })
        
        return status

    def get_history(self) -> List[Dict]:
        return list(self.engagement_history)

monitor = StudentMonitor()
app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.websocket("/ws/student")
async def student_endpoint(websocket: WebSocket):
    await websocket.accept()
    try:
        while True:
            data = await websocket.receive_text()
            message = json.loads(data)
            if message.get("type") == "frame":
                if result := monitor.process_frame(message["data"]):
                    await websocket.send_json({"type": "status", "data": result})
    except WebSocketDisconnect:
        pass

@app.websocket("/ws/teacher")
async def teacher_endpoint(websocket: WebSocket):
    await websocket.accept()
    try:
        while True:
            await asyncio.sleep(0.5)
            
            is_alert = (
                monitor.multiple_faces_detected or 
                (monitor.gaze_away_start and 
                 (datetime.now() - monitor.gaze_away_start).total_seconds() > monitor.gaze_away_threshold)
            )
            
            level = EngagementLevel.NEUTRAL.value
            if is_alert:
                level = EngagementLevel.ALERT.value
            elif monitor.current_emotion == "Confused":
                level = EngagementLevel.CONFUSED.value
            elif monitor.current_emotion == "Focused/Neutral":
                level = EngagementLevel.FOCUSED.value

            await websocket.send_json({
                "type": "update",
                "data": {
                    "engagement_level": level,
                    "emotion": monitor.current_emotion,
                    "alert": is_alert,
                    "history": monitor.get_history()[-60:]
                }
            })
    except WebSocketDisconnect:
        pass

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)

