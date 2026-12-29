


from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS
import sqlite3
import uuid
import os
from pathlib import Path
from werkzeug.utils import secure_filename

app = Flask(__name__)
CORS(app)

# DATABASE AND UPLOAD SETTINGS

BASE_DIR = Path(__file__).resolve().parent

DATABASE = Path(os.environ.get(
    "DATABASE_PATH",
    str(BASE_DIR / "resqlink.db")
))

UPLOAD_FOLDER = Path(os.environ.get(
    "UPLOAD_FOLDER",
    str(BASE_DIR / "uploads")
))

UPLOAD_FOLDER.mkdir(parents=True, exist_ok=True)

ALLOWED_AUDIO_EXTENSIONS = {"webm", "ogg", "mp4", "wav"}
MAX_AUDIO_SIZE = 10 * 1024 * 1024

app.config["MAX_CONTENT_LENGTH"] = MAX_AUDIO_SIZE + (1024 * 1024)


# DATABASE CONNECTION

def get_db_connection():
    connection = sqlite3.connect(DATABASE)
    connection.row_factory = sqlite3.Row
    return connection


# INITIALIZE DATABASE

def init_db():
    connection = get_db_connection()

    connection.execute("""
        CREATE TABLE IF NOT EXISTS emergency_requests (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            emergency_type TEXT NOT NULL,
            message TEXT,
            latitude REAL,
            longitude REAL,
            status TEXT DEFAULT 'Pending',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            voice_filename TEXT,
            voice_mimetype TEXT
        )
    """)

    connection.execute("""
        CREATE TABLE IF NOT EXISTS disaster_alerts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            alert_type TEXT NOT NULL,
            area TEXT NOT NULL,
            level TEXT NOT NULL,
            message TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    # Add voice columns to an existing database without deleting records.

    existing_columns = [
        column["name"]
        for column in connection.execute(
            "PRAGMA table_info(emergency_requests)"
        ).fetchall()
    ]

    if "voice_filename" not in existing_columns:
        connection.execute(
            "ALTER TABLE emergency_requests ADD COLUMN voice_filename TEXT"
        )

    if "voice_mimetype" not in existing_columns:
        connection.execute(
            "ALTER TABLE emergency_requests ADD COLUMN voice_mimetype TEXT"
        )

    connection.commit()
    connection.close()


# HOME AND HEALTH CHECK

@app.route("/")
def home():
    return jsonify({
        "message": "ResQLink backend is running successfully"
    })


@app.route("/api/health")
def health():
    return jsonify({
        "status": "success",
        "message": "ResQLink backend is working"
    })


# CREATE EMERGENCY REQUEST

@app.route("/api/requests", methods=["POST"])
def create_request():
    data = request.get_json(silent=True) or {}

    emergency_type = data.get("emergency_type")

    if not emergency_type:
        return jsonify({
            "message": "Emergency type is required"
        }), 400

    message = data.get("message", "")

    latitude = data.get("latitude")
    longitude = data.get("longitude")

    connection = get_db_connection()

    cursor = connection.execute("""
        INSERT INTO emergency_requests
        (emergency_type, message, latitude, longitude, status)
        VALUES (?, ?, ?, ?, ?)
    """, (
        emergency_type,
        message,
        latitude,
        longitude,
        "Pending"
    ))

    request_id = cursor.lastrowid

    connection.commit()
    connection.close()

    return jsonify({
        "status": "success",
        "message": "Emergency request saved successfully",
        "request_id": request_id
    }), 201


# GET ALL EMERGENCY REQUESTS

@app.route("/api/requests", methods=["GET"])
def get_requests():
    connection = get_db_connection()

    requests_data = connection.execute("""
        SELECT * FROM emergency_requests
        ORDER BY id DESC
    """).fetchall()

    connection.close()

    requests_list = []

    for row in requests_data:
        item = dict(row)

        filename = item.get("voice_filename")

        item["voice_url"] = (
            f"/uploads/{filename}" if filename else None
        )

        requests_list.append(item)

    return jsonify({
        "status": "success",
        "requests": requests_list
    })


# UPDATE EMERGENCY REQUEST STATUS

@app.route("/api/requests/<int:request_id>", methods=["PATCH"])
def update_request(request_id):
    data = request.get_json(silent=True) or {}

    status = data.get("status")

    if status not in ["Pending", "Resolved"]:
        return jsonify({
            "message": "Invalid request status"
        }), 400

    connection = get_db_connection()

    cursor = connection.execute("""
        UPDATE emergency_requests
        SET status = ?
        WHERE id = ?
    """, (status, request_id))

    connection.commit()
    connection.close()

    if cursor.rowcount == 0:
        return jsonify({
            "message": "Emergency request not found"
        }), 404

    return jsonify({
        "status": "success",
        "message": "Request status updated successfully"
    })


# UPLOAD EMERGENCY VOICE MESSAGE

@app.route(
    "/api/requests/<int:request_id>/voice",
    methods=["POST"]
)
def upload_voice(request_id):
    if "voice" not in request.files:
        return jsonify({
            "message": "No voice recording was provided"
        }), 400

    voice_file = request.files["voice"]

    if not voice_file or not voice_file.filename:
        return jsonify({
            "message": "Please select a voice recording"
        }), 400

    original_filename = secure_filename(voice_file.filename)

    if "." not in original_filename:
        return jsonify({
            "message": "Invalid audio filename"
        }), 400

    extension = original_filename.rsplit(".", 1)[1].lower()

    if extension not in ALLOWED_AUDIO_EXTENSIONS:
        return jsonify({
            "message": "Unsupported audio format"
        }), 400

    # Check audio file size.

    voice_file.stream.seek(0, 2)
    file_size = voice_file.stream.tell()
    voice_file.stream.seek(0)

    if file_size == 0:
        return jsonify({
            "message": "The voice recording is empty"
        }), 400

    if file_size > MAX_AUDIO_SIZE:
        return jsonify({
            "message": "Voice recording must be 10 MB or smaller"
        }), 413

    connection = get_db_connection()

    existing_request = connection.execute("""
        SELECT voice_filename
        FROM emergency_requests
        WHERE id = ?
    """, (request_id,)).fetchone()

    if existing_request is None:
        connection.close()

        return jsonify({
            "message": "Emergency request not found"
        }), 404

    # Create a unique filename.

    unique_filename = f"{uuid.uuid4().hex}.{extension}"
    file_path = UPLOAD_FOLDER / unique_filename

    try:
        voice_file.save(file_path)

        old_filename = existing_request["voice_filename"]

        connection.execute("""
            UPDATE emergency_requests
            SET voice_filename = ?, voice_mimetype = ?
            WHERE id = ?
        """, (
            unique_filename,
            voice_file.mimetype,
            request_id
        ))

        connection.commit()

        # Remove an older recording if one was replaced.

        if old_filename:
            old_path = UPLOAD_FOLDER / old_filename

            if old_path.exists():
                old_path.unlink()

    except Exception:
        connection.rollback()

        if file_path.exists():
            file_path.unlink()

        connection.close()

        return jsonify({
            "message": "Unable to save voice recording"
        }), 500

    connection.close()

    return jsonify({
        "status": "success",
        "message": "Voice recording uploaded successfully",
        "voice_url": f"/uploads/{unique_filename}"
    }), 201


# PLAY / ACCESS SAVED VOICE RECORDINGS

@app.route("/uploads/<path:filename>", methods=["GET"])
def get_voice(filename):
    return send_from_directory(
        UPLOAD_FOLDER,
        filename,
        as_attachment=False
    )


# GET DISASTER ALERTS

@app.route("/api/alerts", methods=["GET"])
def get_alerts():
    connection = get_db_connection()

    alerts = connection.execute("""
        SELECT * FROM disaster_alerts
        ORDER BY id DESC
    """).fetchall()

    connection.close()

    return jsonify({
        "status": "success",
        "alerts": [dict(alert) for alert in alerts]
    })


# CREATE DISASTER ALERT

@app.route("/api/alerts", methods=["POST"])
def create_alert():
    data = request.get_json(silent=True) or {}

    alert_type = data.get("alert_type")
    area = data.get("area")
    level = data.get("level")
    message = data.get("message")

    if not all([alert_type, area, level, message]):
        return jsonify({
            "message": "Please provide all alert details"
        }), 400

    connection = get_db_connection()

    cursor = connection.execute("""
        INSERT INTO disaster_alerts
        (alert_type, area, level, message)
        VALUES (?, ?, ?, ?)
    """, (
        alert_type,
        area,
        level,
        message
    ))

    alert_id = cursor.lastrowid

    connection.commit()
    connection.close()

    return jsonify({
        "status": "success",
        "message": "Alert created successfully",
        "alert_id": alert_id
    }), 201


# UPDATE DISASTER ALERT

@app.route("/api/alerts/<int:alert_id>", methods=["PUT"])
def update_alert(alert_id):
    data = request.get_json(silent=True) or {}

    alert_type = data.get("alert_type")
    area = data.get("area")
    level = data.get("level")
    message = data.get("message")

    if not all([alert_type, area, level, message]):
        return jsonify({
            "message": "Please provide all alert details"
        }), 400

    connection = get_db_connection()

    cursor = connection.execute("""
        UPDATE disaster_alerts
        SET alert_type = ?,
            area = ?,
            level = ?,
            message = ?
        WHERE id = ?
    """, (
        alert_type,
        area,
        level,
        message,
        alert_id
    ))

    connection.commit()
    connection.close()

    if cursor.rowcount == 0:
        return jsonify({
            "message": "Alert not found"
        }), 404

    return jsonify({
        "status": "success",
        "message": "Alert updated successfully"
    })


# DELETE DISASTER ALERT

@app.route("/api/alerts/<int:alert_id>", methods=["DELETE"])
def delete_alert(alert_id):
    connection = get_db_connection()

    cursor = connection.execute("""
        DELETE FROM disaster_alerts
        WHERE id = ?
    """, (alert_id,))

    connection.commit()
    connection.close()

    if cursor.rowcount == 0:
        return jsonify({
            "message": "Alert not found"
        }), 404

    return jsonify({
        "status": "success",
        "message": "Alert deleted successfully"
    })


# HANDLE LARGE UPLOAD ERROR

@app.errorhandler(413)
def file_too_large(error):
    return jsonify({
        "message": "Uploaded file is too large. Maximum size is 10 MB."
    }), 413


# START APPLICATION
init_db()

if __name__ == "__main__":
    print("ResQLink backend is starting...")
    print("Server: http://127.0.0.1:5000")
    app.run(host="127.0.0.1", port=5000, debug=True)
