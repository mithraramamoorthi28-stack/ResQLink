# ResQLink – Smart Emergency Communication and Rescue Coordination System

## About the Project

ResQLink is a web-based emergency communication and rescue coordination system designed to support people during disasters and emergency situations.

The platform provides a simple way to submit emergency help requests, share GPS locations, record voice messages, and monitor requests through a rescue coordination dashboard.

## Objectives

- To provide a simple emergency SOS request system.
- To capture and share the user's GPS location with the request.
- To support voice message recording for emergency communication.
- To display disaster-related alerts.
- To help coordinators monitor and manage emergency requests.

## Key Features

- **Emergency SOS:** Submit emergency requests with an emergency type and message.
- **GPS Location Detection:** Capture the user's current location with browser permission.
- **Voice Recording:** Record and upload voice messages with emergency requests.
- **Disaster Alerts:** Display alerts for different disaster situations.
- **Rescue Coordination Dashboard:** Monitor total, pending, and resolved emergency requests.
- **Resolution Progress:** View the percentage of resolved requests.
- **Coordinator Section:** Create and manage disaster alerts.

## Technologies Used

**Frontend**
- HTML5
- CSS3
- JavaScript

**Backend**
- Python
- Flask
- Flask-CORS

**Database**
- SQLite

**Development Tools**
- Visual Studio Code
- Git
- GitHub

## System Architecture

1. Users interact with the ResQLink website.
2. JavaScript sends emergency request information to the Flask backend.
3. Flask processes the information and stores it in the SQLite database.
4. The coordinator dashboard retrieves and displays emergency requests.
5. Voice recordings are stored in the uploads directory and linked to their respective requests.

## Project Structure

```text
ResQLink/
├── app.py
├── index.html
├── style.css
├── script.js
├── requirements.txt
└── .gitignore
```

## How to Run the Project Locally

1. Clone the repository:

```bash
git clone https://github.com/mithraramamoorthi28-stack/ResQLink.git
```

2. Navigate to the project directory:

```bash
cd ResQLink
```

3. Create and activate a virtual environment.

4. Install the required dependencies:

```bash
pip install -r requirements.txt
```

5. Start the Flask backend:

```bash
python app.py
```

6. Open `index.html` using VS Code Live Server.

## Important Note

ResQLink is an academic project prototype developed for demonstrating emergency communication and rescue coordination concepts. It does not currently connect to actual emergency services or guarantee delivery of requests to real rescue teams. Disaster alerts are demonstration data unless connected to a verified live alert source.

## Future Enhancements

- Integration with verified emergency notification services.
- Advanced location-based rescue coordination.
- Real-time communication between users and rescue teams.
- Improved disaster monitoring and alert distribution.

## Developer

**Mithra R.**

B.E. Computer and Communication Engineering

V.S.B. Engineering College, Karur

---

*ResQLink – Connecting People with Help When It Matters Most.*
