document.addEventListener("DOMContentLoaded", () => {

    const form = document.getElementById("form-lembrete");
    const lista = document.getElementById("lista-lembretes");
    const qtdTotal = document.getElementById("qtd-total");
    const qtdTomados = document.getElementById("qtd-tomados");
    const vazio = document.getElementById("vazio");

    const pacienteInput = document.getElementById("paciente");
    const remedioInput = document.getElementById("remedio");
    const horarioInput = document.getElementById("horario");
    const doseInput = document.getElementById("dose");

    let lembretes = JSON.parse(localStorage.getItem("lembretes")) || [];
    let historico = JSON.parse(localStorage.getItem("historicoConsumo")) || [];

    const ctx = document.getElementById("graficoConsumo").getContext("2d");

    // Criação do botão de notificações
    const summarySection = document.querySelector(".summary");
    const btnNotificacao = document.createElement("button");
    btnNotificacao.textContent = "🔔 Ativar Alarmes";
    btnNotificacao.style.cssText = "background: var(--primary); color: white; border: none; padding: 6px 12px; border-radius: 8px; cursor: pointer; font-size: 0.9rem; margin-left: auto;";
    summarySection.appendChild(btnNotificacao);

    btnNotificacao.addEventListener("click", () => {
        if ("Notification" in window) {
            Notification.requestPermission().then(perm => {
                if (perm === "granted") {
                    btnNotificacao.textContent = "🔔 Alarmes Ativos";
                    btnNotificacao.style.background = "var(--secondary)"; // Corrigido aqui (adicionado aspas)
                    btnNotificacao.disabled = true;
                }
            });
        }
    });

    // Função para tocar um som de alarme simples
    function tocarAlarme() {
        const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        
        [0, 300, 600].forEach(delay => {
            setTimeout(() => {
                const osc = audioCtx.createOscillator();
                const gain = audioCtx.createGain();
                osc.type = "sine";
                osc.frequency.setValueAtTime(880, audioCtx.currentTime); 
                gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
                gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
                osc.connect(gain);
                gain.connect(audioCtx.destination);
                osc.start();
                osc.stop(audioCtx.currentTime + 0.3);
            }, delay);
        });
    }

    // Função que checa os horários
    function checarHorarios() {
        const agora = new Date();
        const horaAtual = String(agora.getHours()).padStart(2, "0");
        const minutoAtual = String(agora.getMinutes()).padStart(2, "0");
        const horarioFormatado = `${horaAtual}:${minutoAtual}`;

        lembretes.forEach(item => {
            if (item.horario === horarioFormatado && !item.tomado) {
                if (!item.notificadoHoje) {
                    item.notificadoHoje = true;
                    tocarAlarme();

                    if ("Notification" in window && Notification.permission === "granted") {
                        new Notification(`Hora do Remédio: ${item.paciente}`, {
                            body: `Está na hora de tomar ${item.remedio} (${item.dose}).`,
                        });
                    }
                }
            }
        });
    }

    // Intervalo de checagem dos alarmes
    setInterval(() => {
        const agora = new Date();
        if (agora.getSeconds() === 0) {
            lembretes.forEach(item => {
                if (item.horario !== `${String(agora.getHours()).padStart(2, "0")}:${String(agora.getMinutes()).padStart(2, "0")}`) {
                    delete item.notificadoHoje;
                }
            });
        }
        checarHorarios();
    }, 1000);

    // Configuração do gráfico Chart.js
    const grafico = new Chart(ctx, {
        type: "bar",
        data: {
            labels: ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"],
            datasets: [{
                label: "Remédios Tomados",
                data: [0, 0, 0, 0, 0, 0, 0]
            }]
        },
        options: {
            responsive: true,
            plugins: {
                legend: {
                    display: true
                }
            }
        }
    });

    function salvar() {
        localStorage.setItem("lembretes", JSON.stringify(lembretes));
        localStorage.setItem("historicoConsumo", JSON.stringify(historico));
    }

    function atualizarGrafico() {
        const semana = [0, 0, 0, 0, 0, 0, 0];

        historico.forEach(item => {
            const dia = new Date(item.data).getDay();
            semana[dia]++;
        });

        grafico.data.datasets[0].data = semana;
        grafico.update();
    }

    function atualizarTela() {
        lista.innerHTML = "";
        let tomados = 0;

        if (lembretes.length === 0) {
            vazio.style.display = "block";
        } else {
            vazio.style.display = "none";
        }

        lembretes.forEach((item, index) => {
            if (item.tomado) tomados++;

            const li = document.createElement("li");
            li.innerHTML = `
                <strong>${item.remedio}</strong><br>
                Paciente: ${item.paciente}<br>
                Horário: ${item.horario}<br>
                Dose: ${item.dose}<br><br>

                <button class="tomar">
                    ${item.tomado ? "Tomado ✓" : "Marcar como tomado"}
                </button>

                <button class="excluir">
                    Excluir
                </button>
            `;

            li.querySelector(".tomar").addEventListener("click", () => {
                if (!lembretes[index].tomado) {
                    lembretes[index].tomado = true;

                    historico.push({
                        paciente: item.paciente,
                        remedio: item.remedio,
                        data: new Date().toISOString()
                    });

                    salvar();
                    atualizarTela();
                    atualizarGrafico();
                }
            });

            li.querySelector(".excluir").addEventListener("click", () => {
                if (lembretes[index].tomado) {
                    const histIndex = historico.map(h => h.paciente === item.paciente && h.remedio === item.remedio).lastIndexOf(true);
                    if (histIndex !== -1) {
                        historico.splice(histIndex, 1);
                    }
                }

                lembretes.splice(index, 1);
                salvar();
                atualizarTela();
                atualizarGrafico();
            });

            lista.appendChild(li);
        });

        qtdTotal.textContent = lembretes.length;
        qtdTomados.textContent = tomados;
    }

    form.addEventListener("submit", (e) => {
        e.preventDefault();

        const novo = {
            paciente: pacienteInput.value,
            remedio: remedioInput.value,
            horario: horarioInput.value,
            dose: doseInput.value,
            tomado: false
        };

        lembretes.push(novo);

        salvar();
        atualizarTela();
        form.reset();
    });

    if ("Notification" in window && Notification.permission === "granted") {
        btnNotificacao.textContent = "🔔 Alarmes Ativos";
        btnNotificacao.style.background = "#43a047";
        btnNotificacao.disabled = true;
    }

    atualizarTela();
    atualizarGrafico();
}); 