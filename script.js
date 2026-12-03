// ==========================================
// ESTADO DO JOGO
// ==========================================
let teams = [
    { id: 0, name: "Dupla 1", score: 0 },
    { id: 1, name: "Dupla 2", score: 0 },
    { id: 2, name: "Dupla 3", score: 0 },
    { id: 3, name: "Dupla 4", score: 0 }
];

let kingIndex = 0;          // Dupla no lado do Rei
let challengerIndex = 1;    // Dupla no lado Desafiante
let queueIndexes = [2, 3];  // Fila de espera

let currentRally = 1;       // Contador de ralis/rodadas

let matchDuration = 15 * 60; // Duração em segundos (padrão 15 min)
let timerSeconds = matchDuration;
let timerInterval = null;
let isTimerRunning = false;

// Contexto de Áudio Web (Global para compatibilidade com Chrome/Celular)
let audioCtx = null;

// ==========================================
// ELEMENTOS DO DOM
// ==========================================
const timerDisplay = document.getElementById('timerDisplay');
const btnStart = document.getElementById('btnStart');
const btnPause = document.getElementById('btnPause');
const kingTeamName = document.getElementById('kingTeamName');
const kingScore = document.getElementById('kingScore');
const challengerTeamName = document.getElementById('challengerTeamName');
const challengerScore = document.getElementById('challengerScore');
const nextTeamText = document.getElementById('nextTeamText');
const queueList = document.getElementById('queueList');
const leaderboardBody = document.getElementById('leaderboardBody');
const teamInputsContainer = document.getElementById('teamInputsContainer');

// ==========================================
// INICIALIZAÇÃO
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    updateUI();
    setupConfigModal();
});

// ==========================================
// LÓGICA REGRAS KING OF THE COURT (KOTC)
// ==========================================

// 1. Rei vence o rali: Pontua +1, desafiante vai pro fim da fila, próximo entra e avança o rali
function scoreKingPoint() {
    initAudio(); // Garante permissão de áudio no clique
    teams[kingIndex].score += 1;
    
    // Desafiante vai para o final da fila
    queueIndexes.push(challengerIndex);
    
    // Próximo da fila assume como novo Desafiante
    challengerIndex = queueIndexes.shift();
    
    currentRally++; // Incrementa o contador de rodadas
    updateUI();
}

// 2. Desafiante vence o rali: Toma o lugar do Rei, Rei vai pra fila e avança o rali
function challengerWinsRally() {
    initAudio(); // Garante permissão de áudio no clique
    
    // Rei antigo vai para o fim da fila
    queueIndexes.push(kingIndex);
    
    // Desafiante atual se torna o novo Rei
    kingIndex = challengerIndex;
    
    // Próximo da fila assume como novo Desafiante
    challengerIndex = queueIndexes.shift();
    
    currentRally++; // Incrementa o contador de rodadas
    updateUI();
}

// ==========================================
// ATUALIZAÇÃO DA INTERFACE (UI)
// ==========================================
function updateUI() {
    // Exibe a rodada/rali atual
    const rallyElement = document.getElementById('rallyCount');
    if (rallyElement) {
        rallyElement.innerText = currentRally;
    }

    // Nome e Placar dos Times Atuais
    if (kingTeamName) kingTeamName.innerText = teams[kingIndex].name;
    if (kingScore) kingScore.innerText = teams[kingIndex].score;
    
    if (challengerTeamName) challengerTeamName.innerText = teams[challengerIndex].name;
    if (challengerScore) challengerScore.innerText = teams[challengerIndex].score;

    // Fila de Espera
    if (queueIndexes.length > 0) {
        if (nextTeamText) nextTeamText.innerText = teams[queueIndexes[0]].name;
    } else {
        if (nextTeamText) nextTeamText.innerText = "Nenhuma dupla na fila";
    }

    if (queueList) {
        queueList.innerHTML = '';
        queueIndexes.forEach(idx => {
            const li = document.createElement('li');
            li.className = 'list-group-item bg-transparent text-light border-secondary d-flex justify-content-between align-items-center';
            li.innerHTML = `<span>${teams[idx].name}</span> <span class="badge bg-secondary rounded-pill">${teams[idx].score} pts</span>`;
            queueList.appendChild(li);
        });
    }

    // Tabela de Classificação
    renderLeaderboard();
}

function renderLeaderboard() {
    if (!leaderboardBody) return;
    leaderboardBody.innerHTML = '';
    
    // Verifica se a partida já teve algum ponto marcado
    const totalScore = teams.reduce((acc, t) => acc + t.score, 0);
    const hasStartedScoring = totalScore > 0;

    // Clona os times para ordenar sem alterar a ordem das posições da fila
    let sortedTeams = [...teams];
    if (hasStartedScoring) {
        sortedTeams.sort((a, b) => b.score - a.score);
    }

    const badge = document.getElementById('totalTeamsBadge');
    if (badge) badge.innerText = `${teams.length} Duplas`;

    sortedTeams.forEach((team, rank) => {
        const tr = document.createElement('tr');
        
        let statusBadge = '';
        if (team.id === kingIndex) {
            statusBadge = '<span class="badge bg-warning text-dark"><i class="fa-solid fa-crown me-1"></i>Rei</span>';
        } else if (team.id === challengerIndex) {
            statusBadge = '<span class="badge bg-info text-dark"><i class="fa-solid fa-shield-halved me-1"></i>Desafiante</span>';
        } else {
            statusBadge = '<span class="badge bg-secondary">Na Fila</span>';
        }

        // Se ninguém pontuou, exibe número neutro; se houver pontos, exibe ícones de destaque
        let positionDisplay = `<span class="fw-bold text-muted">${rank + 1}º</span>`;
        if (hasStartedScoring) {
            if (rank === 0) positionDisplay = '<i class="fa-solid fa-trophy text-warning fs-5"></i>';
            else if (rank === 1) positionDisplay = '<i class="fa-solid fa-medal text-light fs-5"></i>';
            else if (rank === 2) positionDisplay = '<i class="fa-solid fa-award text-danger fs-5"></i>';
        }

        tr.innerHTML = `
            <td>${positionDisplay}</td>
            <td class="fw-bold">${team.name}</td>
            <td class="text-center">${statusBadge}</td>
            <td class="text-end pe-4 font-monospace fs-5">${team.score}</td>
        `;
        leaderboardBody.appendChild(tr);
    });
}

// ==========================================
// CONTROLE DO CRONÔMETRO
// ==========================================
function updateTimerDisplay() {
    const min = Math.floor(timerSeconds / 60);
    const sec = timerSeconds % 60;
    if (timerDisplay) {
        timerDisplay.innerText = `${min.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`;
    }
}

function startTimer() {
    initAudio(); // Ativa permissão de som no Chrome/Celular
    
    if (isTimerRunning) return;
    isTimerRunning = true;
    
    if (btnStart) btnStart.classList.add('d-none');
    if (btnPause) btnPause.classList.remove('d-none');

    timerInterval = setInterval(() => {
        if (timerSeconds > 0) {
            timerSeconds--;
            updateTimerDisplay();
        } else {
            pauseTimer();
            playAlarmSound();
            alert("⏰ TEMPO DE JOGO ENCERRADO!");
        }
    }, 1000);
}

function pauseTimer() {
    isTimerRunning = false;
    clearInterval(timerInterval);
    if (btnPause) btnPause.classList.add('d-none');
    if (btnStart) btnStart.classList.remove('d-none');
}

function resetMatch() {
    if (confirm("Tem certeza que deseja reiniciar o placar e zerar as pontuações?")) {
        pauseTimer();
        timerSeconds = matchDuration;
        updateTimerDisplay();
        
        currentRally = 1; // Reseta para o 1º Rali
        teams.forEach(t => t.score = 0);
        
        kingIndex = 0;
        challengerIndex = 1;
        queueIndexes = [];
        for (let i = 2; i < teams.length; i++) {
            queueIndexes.push(i);
        }

        updateUI();
    }
}

// ==========================================
// ÁUDIO E SOM DE ALARME (Web Audio API)
// ==========================================
function initAudio() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
}

function playAlarmSound() {
    try {
        initAudio();

        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(440, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(880, audioCtx.currentTime + 0.5);
        
        gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);
        
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        
        osc.start();
        osc.stop(audioCtx.currentTime + 0.5);
    } catch (e) {
        console.log("Erro ao reproduzir áudio:", e);
    }
}

// ==========================================
// CONFIGURAÇÕES E MODAL
// ==========================================
function setupConfigModal() {
    const teamCountInput = document.getElementById('teamCount');
    if (teamCountInput) {
        teamCountInput.addEventListener('change', () => {
            renderTeamInputs(parseInt(teamCountInput.value));
        });
    }

    renderTeamInputs(teams.length);
}

function renderTeamInputs(count) {
    if (!teamInputsContainer) return;
    teamInputsContainer.innerHTML = '';
    for (let i = 0; i < count; i++) {
        const inputGroup = document.createElement('div');
        inputGroup.className = 'input-group input-group-sm';
        const defaultName = teams[i] ? teams[i].name : `Dupla ${i + 1}`;
        inputGroup.innerHTML = `
            <span class="input-group-text bg-secondary border-secondary text-light">#${i + 1}</span>
            <input type="text" class="form-control bg-secondary bg-opacity-20 text-light border-secondary team-name-input" value="${defaultName}">
        `;
        teamInputsContainer.appendChild(inputGroup);
    }
}

function applySettings() {
    const minutesInput = document.getElementById('matchMinutes');
    const newMinutes = minutesInput ? (parseInt(minutesInput.value) || 15) : 15;
    const nameInputs = document.querySelectorAll('.team-name-input');
    
    matchDuration = newMinutes * 60;
    
    // Atualiza a lista de times
    teams = [];
    nameInputs.forEach((input, idx) => {
        teams.push({
            id: idx,
            name: input.value.trim() || `Dupla ${idx + 1}`,
            score: 0
        });
    });

    // Fecha o modal
    const modalEl = document.getElementById('configModal');
    if (modalEl && window.bootstrap) {
        const modal = bootstrap.Modal.getInstance(modalEl);
        if (modal) modal.hide();
    }

    // Reinicia a partida
    resetMatch();
}