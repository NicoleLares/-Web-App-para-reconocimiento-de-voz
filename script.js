document.addEventListener('DOMContentLoaded', () => {
    // --- ELEMENTOS DEL DOM ---
    const recordButton = document.getElementById('recordButton');
    const statusSpan = document.getElementById('status');
    const recognizedTextP = document.getElementById('recognizedText');
    const commandTextP = document.getElementById('commandText');

    // --- VARIABLE PARA GUARDAR LA API KEY ---
    let OPENAI_API_KEY = null;

    // --- FUNCIÓN PARA OBTENER API KEY DESDE MOCKAPI ---
    async function obtenerApiKey() {
        try {
            const response = await fetch("https://68e538728e116898997ee561.mockapi.io/apikey");
            if (!response.ok) throw new Error("Error al obtener la API Key desde MockAPI");

            const data = await response.json();
            OPENAI_API_KEY = data[0].api_key; // Ajusta el nombre si tu campo se llama distinto
            console.log("✅ API Key obtenida desde MockAPI");

        } catch (error) {
            console.error("❌ Error al obtener la API key:", error);
            alert("No se pudo obtener la API key. Verifica la conexión con MockAPI.");
        }
    }

    // --- LLAMAR A obtenerApiKey AL INICIAR ---
    obtenerApiKey();

    // --- VARIABLES DE ESTADO Y CONFIGURACIÓN ---
    let mediaRecorder;
    let audioChunks = [];
    let isRecording = false;
    const KEYWORD = 'cosmo';

    // --- DICCIONARIO DE COMANDOS (sin cambios) ---
    const COMANDO_ALIASES = {
        'adelante': 'adelante', 'avanza': 'adelante',
        'atras': 'atras', 'retrocede': 'atras',
        'detener': 'detener', 'detente': 'detener', 'para': 'detener',
        'vuelta derecha': 'vuelta adelante derecha', 'adelante derecha': 'vuelta adelante derecha', 'vuelta adelante derecha': 'vuelta adelante derecha',
        'vuelta izquierda': 'vuelta adelante izquierda', 'adelante izquierda': 'vuelta adelante izquierda', 'vuelta adelante izquierda': 'vuelta adelante izquierda',
        'vuelta atras derecha': 'vuelta atras derecha', 'atras derecha': 'vuelta atras derecha',
        'vuelta atras izquierda': 'vuelta atras izquierda', 'atras izquierda': 'vuelta atras izquierda',
        'giro 90 derecha': 'giro 90° derecha', 'gira 90 derecha': 'giro 90° derecha',
        'giro 90 izquierda': 'giro 90° izquierda', 'gira 90 izquierda': 'giro 90° izquierda',
        'giro 360 derecha': 'giro 360° derecha', 'giro completo derecha': 'giro 360° derecha',
        'giro 360 izquierda': 'giro 360° izquierda', 'giro completo izquierda': 'giro 360° izquierda'
    };

    // --- LÓGICA DE GRABACIÓN ---
    const startRecording = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            mediaRecorder = new MediaRecorder(stream);
            mediaRecorder.ondataavailable = event => audioChunks.push(event.data);
            mediaRecorder.onstop = sendAudioToOpenAI;
            audioChunks = [];
            mediaRecorder.start();
            isRecording = true;
            statusSpan.textContent = 'Grabando...';
            recordButton.textContent = 'Detener Grabación';
            recordButton.classList.add('recording');
        } catch (error) {
            console.error("Error al acceder al micrófono:", error);
            statusSpan.textContent = 'Error de micrófono';
            alert("No se pudo acceder al micrófono. Por favor, otorga los permisos necesarios.");
        }
    };

    const stopRecording = () => {
        if (mediaRecorder && mediaRecorder.state === 'recording') {
            mediaRecorder.stop();
            isRecording = false;
            statusSpan.textContent = 'Procesando...';
            recordButton.textContent = 'Iniciar Grabación';
            recordButton.classList.remove('recording');
        }
    };

    // --- ENVÍO DE AUDIO A OPENAI ---
    const sendAudioToOpenAI = async () => {
        if (!OPENAI_API_KEY) {
            alert("Aún no se ha cargado la API Key. Espera un momento e inténtalo de nuevo.");
            return;
        }

        if (audioChunks.length === 0) {
            statusSpan.textContent = 'Grabación vacía.';
            return;
        }

        const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
        const audioFile = new File([audioBlob], "recording.webm", { type: "audio/webm" });
        const formData = new FormData();
        formData.append('file', audioFile);
        formData.append('model', 'whisper-1');
        formData.append('language', 'es');

        try {
            const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${OPENAI_API_KEY}` },
                body: formData
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(`Error de la API de OpenAI: ${errorData.error.message}`);
            }

            const data = await response.json();
            const transcript = data.text.trim().toLowerCase();
            recognizedTextP.textContent = data.text;
            statusSpan.textContent = 'Listo';
            processCommand(transcript);

        } catch (error) {
            console.error("Error al enviar audio a OpenAI:", error);
            statusSpan.textContent = 'Error en la API';
            recognizedTextP.textContent = error.message;
        }
    };

    // --- LIMPIAR TEXTO ---
    const normalizeText = (text) => {
        return text
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/[.,\/#!$%\^&\*;:{}=\-_`~()]/g, "")
            .trim();
    };

    // --- PROCESAR COMANDO ---
    const processCommand = (transcript) => {
        if (!transcript.toLowerCase().startsWith(KEYWORD)) {
            commandTextP.textContent = `La orden debe iniciar con "${KEYWORD}"`;
            return;
        }

        const potentialCommand = transcript.substring(KEYWORD.length);
        const normalizedCommand = normalizeText(potentialCommand);

        const foundCommand = COMANDO_ALIASES[normalizedCommand];

        if (foundCommand) {
            commandTextP.textContent = foundCommand.toUpperCase();
            console.log(`Comando ejecutado: ${foundCommand}`);
        } else {
            commandTextP.textContent = "Comando no reconocido";
        }
    };

    // --- EVENTO DE CLIC ---
    recordButton.addEventListener('click', () => {
        if (isRecording) {
            stopRecording();
        } else {
            startRecording();
        }
    });
});
