
// =============================================
// RESQLINK - COMPLETE JAVASCRIPT
// =============================================

const API_BASE = "https://resqlink-mithra.onrender.com";


// =============================================
// GLOBAL VARIABLES
// =============================================

let currentLocation = null;
let mediaRecorder = null;
let recordedAudio = null;
let audioChunks = [];
let audioPreviewURL = null;
let editingAlertId = null;


// =============================================
// COMMON HELPER FUNCTIONS
// =============================================

function getElement(id) {
    return document.getElementById(id);
}

function showMessage(element, message, color = "#176b91") {
    if (!element) return;

    element.textContent = message;
    element.style.color = color;
}

async function apiRequest(endpoint, options = {}) {
    const response = await fetch(API_BASE + endpoint, options);

    if (!response.ok) {
        let message = "Server request failed.";

        try {
            const error = await response.json();
            message = error.message || message;
        } catch {
            // Keep default error message.
        }

        throw new Error(message);
    }

    return response.json();
}

function createTextElement(tag, text, className = "") {
    const element = document.createElement(tag);

    element.textContent = text;

    if (className) {
        element.className = className;
    }

    return element;
}

function formatDate(dateValue) {
    if (!dateValue) return "Date unavailable";

    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) {
        return String(dateValue);
    }

    return date.toLocaleString("en-IN");
}


// =============================================
// SOS - LOCATION DETECTION
// =============================================

function getUserLocation() {

    const locationStatus = getElement("locationStatus");

    if (!navigator.geolocation) {

        showMessage(
            locationStatus,
            "Geolocation is not supported by this browser.",
            "#d92340"
        );

        return;
    }

    showMessage(
        locationStatus,
        "Detecting your location..."
    );

    navigator.geolocation.getCurrentPosition(

        function (position) {

            currentLocation = {
                latitude: position.coords.latitude,
                longitude: position.coords.longitude
            };

            showMessage(
                locationStatus,
                "Location detected successfully! 📍",
                "#16855f"
            );

        },

        function (error) {

            currentLocation = null;

            let message = "Unable to detect location.";

            if (error.code === error.PERMISSION_DENIED) {
                message = "Location permission denied. Please allow location access.";
            } else if (error.code === error.POSITION_UNAVAILABLE) {
                message = "Location information is unavailable.";
            } else if (error.code === error.TIMEOUT) {
                message = "Location request timed out. Please try again.";
            }

            showMessage(
                locationStatus,
                message,
                "#d92340"
            );

        },

        {
            enableHighAccuracy: true,
            timeout: 15000,
            maximumAge: 0
        }

    );
}


getElement("getLocationButton").addEventListener(
    "click",
    getUserLocation
);


// SOS button scrolls to the emergency form and requests location.
// It does not submit an emergency request automatically.

getElement("sosButton").addEventListener("click", function () {

    getElement("sosForm").scrollIntoView({
        behavior: "smooth",
        block: "center"
    });

    getUserLocation();

});


// =============================================
// SOS - SUBMIT EMERGENCY REQUEST
// =============================================

getElement("sosForm").addEventListener(
    "submit",
    async function (event) {

        event.preventDefault();

        const emergencyType =
            getElement("emergencyType").value;

        const emergencyMessage =
            getElement("emergencyMessage").value.trim();

        const sosStatus =
            getElement("sosStatus");

        if (!emergencyType) {

            showMessage(
                sosStatus,
                "Please select an emergency type.",
                "#d92340"
            );

            return;
        }

        const emergencyReport = {

            emergency_type: emergencyType,

            message: emergencyMessage,

            latitude: currentLocation
                ? currentLocation.latitude
                : null,

            longitude: currentLocation
                ? currentLocation.longitude
                : null

        };

        showMessage(
            sosStatus,
            "Submitting emergency request..."
        );

        const submitButton =
            getElement("sosForm").querySelector(
                'button[type="submit"]'
            );

        submitButton.disabled = true;

        try {

            const result = await apiRequest(
                "/api/requests",
                {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify(emergencyReport)
                }
            );

            const requestId = result.request_id;

            showMessage(
                sosStatus,
                "Emergency request saved successfully. Request ID: " +
                requestId +
                ". Note: This prototype has NOT sent the request to actual rescuers.",
                "#16855f"
            );

            // Upload recorded voice if available.
            if (recordedAudio && requestId) {

                try {

                    await uploadVoiceMessage(requestId);

                    showMessage(
                        sosStatus,
                        "Emergency request and voice message saved. Request ID: " +
                        requestId +
                        ". This prototype has NOT sent the request to actual rescuers.",
                        "#16855f"
                    );

                } catch (voiceError) {

                    showMessage(
                        sosStatus,
                        "Emergency request saved, but voice upload failed: " +
                        voiceError.message +
                        ". The request has NOT been sent to rescuers.",
                        "#d97706"
                    );

                }

            }

            getElement("sosForm").reset();

            await loadRequests();

        } catch (error) {

            showMessage(
                sosStatus,
                "Unable to save emergency request: " + error.message,
                "#d92340"
            );

        } finally {

            submitButton.disabled = false;

        }

    }
);


// =============================================
// VOICE RECORDING
// =============================================

const startRecording =
    getElement("startRecording");

const stopRecording =
    getElement("stopRecording");

const clearRecording =
    getElement("clearRecording");

const recordingStatus =
    getElement("recordingStatus");

const audioPreview =
    getElement("audioPreview");


startRecording.addEventListener(
    "click",
    async function () {

        if (!navigator.mediaDevices ||
            !navigator.mediaDevices.getUserMedia ||
            !window.MediaRecorder) {

            showMessage(
                recordingStatus,
                "Voice recording is not supported in this browser.",
                "#d92340"
            );

            return;
        }

        try {

            const stream =
                await navigator.mediaDevices.getUserMedia({
                    audio: true
                });

            audioChunks = [];

            mediaRecorder = new MediaRecorder(stream);

            mediaRecorder.ondataavailable = function (event) {

                if (event.data.size > 0) {
                    audioChunks.push(event.data);
                }

            };

            mediaRecorder.onstop = function () {

                const mimeType =
                    mediaRecorder.mimeType || "audio/webm";

                recordedAudio = new Blob(
                    audioChunks,
                    { type: mimeType }
                );

                if (audioPreviewURL) {
                    URL.revokeObjectURL(audioPreviewURL);
                }

                audioPreviewURL =
                    URL.createObjectURL(recordedAudio);

                audioPreview.src = audioPreviewURL;

                stream.getTracks().forEach(
                    track => track.stop()
                );

                showMessage(
                    recordingStatus,
                    "Recording completed. You can preview it or submit your emergency request.",
                    "#16855f"
                );

            };

            mediaRecorder.start();

            startRecording.disabled = true;
            stopRecording.disabled = false;

            showMessage(
                recordingStatus,
                "Recording in progress... 🎙",
                "#d92340"
            );

        } catch (error) {

            showMessage(
                recordingStatus,
                "Microphone access failed: " + error.message,
                "#d92340"
            );

        }

    }
);


stopRecording.addEventListener(
    "click",
    function () {

        if (
            mediaRecorder &&
            mediaRecorder.state === "recording"
        ) {

            mediaRecorder.stop();

            startRecording.disabled = false;
            stopRecording.disabled = true;

        }

    }
);


clearRecording.addEventListener(
    "click",
    function () {

        if (
            mediaRecorder &&
            mediaRecorder.state === "recording"
        ) {

            mediaRecorder.stop();

        }

        recordedAudio = null;
        audioChunks = [];

        if (audioPreviewURL) {

            URL.revokeObjectURL(audioPreviewURL);
            audioPreviewURL = null;

        }

        audioPreview.removeAttribute("src");
        audioPreview.load();

        startRecording.disabled = false;
        stopRecording.disabled = true;

        showMessage(
            recordingStatus,
            "Recording cleared."
        );

    }
);


// =============================================
// VOICE UPLOAD
// =============================================

async function uploadVoiceMessage(requestId) {

    if (!recordedAudio) return;

    const formData = new FormData();

    formData.append(
        "voice",
        recordedAudio,
        "emergency-voice-message.webm"
    );

    await apiRequest(
        "/api/requests/" + requestId + "/voice",
        {
            method: "POST",
            body: formData
        }
    );

}


// =============================================
// DASHBOARD - LOAD EMERGENCY REQUESTS
// =============================================

let allRequests = [];


async function loadRequests() {

    try {

        const result =
            await apiRequest("/api/requests");

        allRequests = result.requests || [];

        updateDashboard();

        displayRequests(allRequests);

        updateResolutionProgress();

        updateRescueLocations(allRequests);

    } catch (error) {

        console.error(
            "Unable to load emergency requests:",
            error
        );

        showMessage(
            getElement("requestsContainer"),
            "Unable to load requests. Please check the backend connection.",
            "#d92340"
        );

    }

}


// =============================================
// DASHBOARD - UPDATE COUNTERS
// =============================================

function updateDashboard() {

    const total = allRequests.length;

    const resolved = allRequests.filter(
        request => request.status === "Resolved"
    ).length;

    const pending = allRequests.filter(
        request => request.status !== "Resolved"
    ).length;

    getElement("totalRequests").textContent = total;

    getElement("pendingRequests").textContent = pending;

    getElement("resolvedRequests").textContent = resolved;

}


// =============================================
// DASHBOARD - AUTOMATIC PROGRESS
// =============================================

function updateResolutionProgress() {

    const total = allRequests.length;

    const resolved = allRequests.filter(
        request => request.status === "Resolved"
    ).length;

    const percentage = total === 0
        ? 0
        : Math.round((resolved / total) * 100);

    getElement("resolutionPercentage").textContent =
        percentage + "%";

    const progressBar =
        getElement("resolutionProgressBar");

    progressBar.style.width = percentage + "%";

    getElement("resolutionProgressTrack").setAttribute(
        "aria-valuenow",
        percentage
    );

    let message = "Waiting for emergency requests.";

    if (total > 0 && percentage === 100) {

        message = "All recorded requests have been resolved!";

    } else if (total > 0) {

        message =
            resolved + " out of " + total +
            " emergency requests resolved.";

    }

    getElement("progressMessage").textContent = message;

}


// =============================================
// DASHBOARD - DISPLAY REQUEST CARDS
// =============================================

function displayRequests(requests) {

    const container =
        getElement("requestsContainer");

    container.replaceChildren();

    if (requests.length === 0) {

        container.appendChild(
            createTextElement(
                "p",
                "No emergency requests found."
            )
        );

        return;
    }

    requests.forEach(function (request) {

        const card = document.createElement("div");

        card.className = "request-card";

        if (request.status === "Resolved") {
            card.classList.add("resolved");
        }

        card.appendChild(
            createTextElement(
                "h3",
                request.emergency_type || "Emergency"
            )
        );

        card.appendChild(
            createTextElement(
                "p",
                "Request ID: " + request.id
            )
        );

        card.appendChild(
            createTextElement(
                "p",
                "Message: " + (request.message || "No message provided")
            )
        );

        card.appendChild(
            createTextElement(
                "p",
                "Status: " + request.status
            )
        );

        card.appendChild(
            createTextElement(
                "p",
                "Submitted: " + formatDate(request.created_at)
            )
        );


        // LOCATION LINK

        if (
            request.latitude !== null &&
            request.latitude !== undefined &&
            request.longitude !== null &&
            request.longitude !== undefined
        ) {

            const mapLink = document.createElement("a");

            mapLink.href =
                "https://www.google.com/maps?q=" +
                encodeURIComponent(
                    request.latitude + "," + request.longitude
                );

            mapLink.target = "_blank";
            mapLink.rel = "noopener noreferrer";

            mapLink.textContent = "📍 View Location";

            card.appendChild(mapLink);

        } else {

            card.appendChild(
                createTextElement(
                    "p",
                    "Location not available."
                )
            );

        }


        // VOICE MESSAGE PLAYER

        if (request.voice_url) {

            const audio = document.createElement("audio");

            audio.controls = true;

            audio.src = request.voice_url.startsWith("http")
                ? request.voice_url
                : API_BASE + request.voice_url;

            audio.style.width = "100%";
            audio.style.marginTop = "12px";

            card.appendChild(audio);

        }


        // RESOLVE BUTTON

        if (request.status !== "Resolved") {

            const resolveButton =
                document.createElement("button");

            resolveButton.textContent = "Mark as Resolved";

            resolveButton.addEventListener(
                "click",
                function () {
                    resolveRequest(request.id);
                }
            );

            card.appendChild(resolveButton);

        }

        container.appendChild(card);

    });

}


// =============================================
// DASHBOARD - RESOLVE REQUEST
// =============================================

async function resolveRequest(requestId) {

    try {

        await apiRequest(
            "/api/requests/" + requestId,
            {
                method: "PATCH",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    status: "Resolved"
                })
            }
        );

        await loadRequests();

    } catch (error) {

        alert(
            "Unable to update request: " + error.message
        );

    }

}


// =============================================
// DASHBOARD - SEARCH AND FILTER
// =============================================

function filterRequests() {

    const searchTerm =
        getElement("searchInput").value.toLowerCase();

    const selectedStatus =
        getElement("statusFilter").value;

    const filteredRequests = allRequests.filter(
        function (request) {

            const matchesSearch =

                (request.emergency_type || "")
                    .toLowerCase()
                    .includes(searchTerm) ||

                (request.message || "")
                    .toLowerCase()
                    .includes(searchTerm);

            const matchesStatus =
                selectedStatus === "All" ||
                request.status === selectedStatus;

            return matchesSearch && matchesStatus;

        }
    );

    displayRequests(filteredRequests);

}


getElement("searchInput").addEventListener(
    "input",
    filterRequests
);

getElement("statusFilter").addEventListener(
    "change",
    filterRequests
);


// =============================================
// DASHBOARD - RESCUE LOCATION LIST
// =============================================

function updateRescueLocations(requests) {

    const mapContainer =
        getElement("rescueMap");

    mapContainer.replaceChildren();

    const locatedRequests = requests.filter(
        request =>
            request.latitude !== null &&
            request.latitude !== undefined &&
            request.longitude !== null &&
            request.longitude !== undefined
    );

    if (locatedRequests.length === 0) {

        mapContainer.appendChild(
            createTextElement(
                "p",
                "No emergency locations are available yet."
            )
        );

        return;
    }

    locatedRequests.forEach(function (request) {

        const locationRow =
            document.createElement("div");

        locationRow.style.padding = "10px";
        locationRow.style.margin = "8px";
        locationRow.style.background = "#ffffff";
        locationRow.style.borderRadius = "8px";

        const title = createTextElement(
            "strong",
            request.emergency_type + " - Request #" + request.id
        );

        const link = document.createElement("a");

        link.href =
            "https://www.google.com/maps?q=" +
            encodeURIComponent(
                request.latitude + "," + request.longitude
            );

        link.target = "_blank";
        link.rel = "noopener noreferrer";

        link.textContent = " Open on Map 📍";

        locationRow.appendChild(title);
        locationRow.appendChild(link);

        mapContainer.appendChild(locationRow);

    });

}


// =============================================
// EMERGENCY ALERTS - LOAD ALERTS
// =============================================

async function loadAlerts() {

    const container =
        getElement("alertsContainer");

    try {

        const result =
            await apiRequest("/api/alerts");

        const alerts = result.alerts || [];

        container.replaceChildren();

        if (alerts.length === 0) {

            container.appendChild(
                createTextElement(
                    "p",
                    "No alerts are currently available."
                )
            );

            return;

        }

        alerts.forEach(function (alert) {

            const card =
                document.createElement("div");

            card.className = "alert-card";

            const level =
                (alert.level || "Information").toLowerCase();

            card.classList.add(level);

            card.appendChild(
                createTextElement(
                    "h3",
                    "⚠ " + (alert.alert_type || "Emergency Alert")
                )
            );

            card.appendChild(
                createTextElement(
                    "p",
                    "Affected Area: " + (alert.area || "Not specified")
                )
            );

            card.appendChild(
                createTextElement(
                    "p",
                    "Alert Level: " + (alert.level || "Information")
                )
            );

            card.appendChild(
                createTextElement(
                    "p",
                    alert.message || "No additional details."
                )
            );

            card.appendChild(
                createTextElement(
                    "small",
                    "Published: " + formatDate(alert.created_at)
                )
            );

            container.appendChild(card);

        });

    } catch (error) {

        console.error("Unable to load alerts:", error);

        showMessage(
            container,
            "Unable to load alerts. Please check the backend connection.",
            "#d92340"
        );

    }

}


// =============================================
// COORDINATOR - CREATE OR EDIT ALERT
// =============================================

getElement("alertForm").addEventListener(
    "submit",
    async function (event) {

        event.preventDefault();

        const alertData = {

            alert_type: getElement("alertType").value,

            area: getElement("alertArea").value.trim(),

            level: getElement("alertLevel").value,

            message: getElement("alertMessage").value.trim()

        };

        const submitButton =
            getElement("alertSubmitButton");

        submitButton.disabled = true;

        try {

            if (editingAlertId !== null) {

                await apiRequest(
                    "/api/alerts/" + editingAlertId,
                    {
                        method: "PUT",

                        headers: {
                            "Content-Type": "application/json"
                        },

                        body: JSON.stringify(alertData)
                    }
                );

            } else {

                await apiRequest(
                    "/api/alerts",
                    {
                        method: "POST",

                        headers: {
                            "Content-Type": "application/json"
                        },

                        body: JSON.stringify(alertData)
                    }
                );

            }

            getElement("alertForm").reset();

            editingAlertId = null;

            submitButton.textContent = "Publish Alert";

            getElement("cancelEditButton").hidden = true;

            await loadAlerts();

            alert("Alert saved successfully!");

        } catch (error) {

            alert(
                "Unable to save alert: " + error.message
            );

        } finally {

            submitButton.disabled = false;

        }

    }
);


// =============================================
// CANCEL ALERT EDIT
// =============================================

getElement("cancelEditButton").addEventListener(
    "click",
    function () {

        editingAlertId = null;

        getElement("alertForm").reset();

        getElement("alertSubmitButton").textContent =
            "Publish Alert";

        getElement("cancelEditButton").hidden = true;

    }
);


// =============================================
// INITIALISE RESQLINK
// =============================================

async function initialiseResQLink() {

    console.log("ResQLink is starting...");

    await Promise.all([
        loadRequests(),
        loadAlerts()
    ]);

    console.log("ResQLink initialisation completed.");

}


// START WEBSITE

initialiseResQLink();
