import cv2
import mediapipe as mp
from mediapipe.tasks import python
from mediapipe.tasks.python import vision
import numpy as np
import base64
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from ultralytics import YOLO
import os

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configuration for MediaPipe Tasks
base_options_face = python.BaseOptions(model_asset_path='face_landmarker.task')
options_face = vision.FaceLandmarkerOptions(
    base_options=base_options_face,
    output_face_blendshapes=True,
    output_facial_transformation_matrixes=True,
    num_faces=5)
face_landmarker = vision.FaceLandmarker.create_from_options(options_face)

base_options_hand = python.BaseOptions(model_asset_path='hand_landmarker.task')
options_hand = vision.HandLandmarkerOptions(
    base_options=base_options_hand,
    num_hands=4)
hand_landmarker = vision.HandLandmarker.create_from_options(options_hand)

# Initialize YOLO model
yolo_model = YOLO('yolov8s.pt') 

class FrameData(BaseModel):
    image: str  # Base64 encoded image

def get_head_pose_from_landmarks(face_landmarks):
    # Simplified head pose logic using landmarks for the new API
    nose_tip = face_landmarks[1]
    chin = face_landmarks[199]
    left_eye = face_landmarks[33]
    right_eye = face_landmarks[263]
    
    pitch = (nose_tip.y - left_eye.y) / (chin.y - left_eye.y + 1e-6)
    yaw = (nose_tip.x - left_eye.x) / (right_eye.x - left_eye.x + 1e-6)
    
    normalized_pitch = (pitch - 0.5) * -100 
    normalized_yaw = (yaw - 0.5) * 100 
    
    return normalized_pitch, normalized_yaw

@app.post("/analyze")
async def analyze_frame(data: FrameData):
    try:
        # Decode base64 image
        header, encoded = data.image.split(",", 1)
        decoded = base64.b64decode(encoded)
        np_data = np.frombuffer(decoded, np.uint8)
        img = cv2.imdecode(np_data, cv2.IMREAD_COLOR)
        
        if img is None:
            raise HTTPException(status_code=400, detail="Invalid image")

        img_rgb = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
        mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=img_rgb)

        # 1. MediaPipe Tasks Processing
        face_result = face_landmarker.detect(mp_image)
        hand_result = hand_landmarker.detect(mp_image)
        
        print(f"[AI] Analyzing frame: Faces={len(face_result.face_landmarks)} Hands={len(hand_result.hand_landmarks)}")

        # 2. YOLO Object Detection (Lower threshold for phones)
        yolo_results = yolo_model(img, conf=0.05, verbose=False)[0]
        
        person_count = 0
        detected_objects_raw = []
        for box in yolo_results.boxes:
            cls_id = int(box.cls[0])
            conf = float(box.conf[0])
            detected_objects_raw.append(f"{cls_id}({conf:.2f})")
            if cls_id == 0:
                person_count += 1

        metrics = {
            "face_count": len(face_result.face_landmarks),
            "head_pose": None,
            "hands_visible": len(hand_result.hand_landmarks) > 0,
            "hand_count": len(hand_result.hand_landmarks),
            "detected_objects": [],
            "suspicious": False,
            "details": []
        }

        # Multi-person Detection (Combining face landmarks and YOLO bodies)
        if metrics["face_count"] > 1 or person_count > 1:
            metrics["details"].append("MULTIPLE_FACES_DETECTED")
        
        if metrics["face_count"] > 0:
            main_face = face_result.face_landmarks[0]
            pitch, yaw = get_head_pose_from_landmarks(main_face)
            metrics["head_pose"] = {"pitch": pitch, "yaw": yaw}
            
            # Gaze Detection Check
            if pitch < -10: 
                metrics["details"].append("LOOKING_DOWN")
            if abs(yaw) > 8:
                metrics["details"].append("LOOKING_SIDE")

        # Hand Detection Check
        if not metrics["hands_visible"]:
            metrics["details"].append("HANDS_HIDDEN")

        # Object Detection (Phones, Laptops, etc.)
        # COCO IDs: 67: cell phone, 63: laptop, 74: clock, 65: remote, 66: keyboard, 73: book
        forbidden_classes = {67: "MOBILE_PHONE", 63: "LAPTOP", 74: "CLOCK", 65: "REMOTE", 66: "KEYBOARD", 73: "BOOK"}
        for box in yolo_results.boxes:
            cls_id = int(box.cls[0])
            conf = float(box.conf[0])
            if cls_id in forbidden_classes:
                obj_name = forbidden_classes[cls_id]
                if obj_name not in metrics["detected_objects"]:
                    metrics["detected_objects"].append(obj_name)
                    metrics["details"].append(f"FORBIDDEN_OBJECT_{obj_name}")
                    print(f"[AI_DETECT] CRITICAL: {obj_name} ({conf:.2f})")

        # Suspicious Logic Implementation
        if metrics["face_count"] == 0:
            metrics["details"].append("NO_FACE_DETECTED")
            metrics["suspicious"] = True
            
        if "LOOKING_DOWN" in metrics["details"] and not metrics["hands_visible"]:
            metrics["details"].append("EYES_DOWN_HANDS_HIDDEN")
            metrics["suspicious"] = True
            
        if metrics["face_count"] > 1 or person_count > 1 or metrics["detected_objects"]:
            metrics["suspicious"] = True

        if metrics["suspicious"]:
            print(f"[AI_ALERT] Flags: {metrics['details']} | Raw YOLO: {detected_objects_raw}")

        return metrics

    except Exception as e:
        print(f"Error: {e}")
        return {"error": str(e), "suspicious": False}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000, workers=1)
