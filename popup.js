document.addEventListener("DOMContentLoaded", () => {
  carregarVagas();
  restaurarRascunho();

  const tabAdd = document.getElementById("tab-add");
  const tabList = document.getElementById("tab-list");
  const tabExport = document.getElementById("tab-export");
  const btnAdd = document.getElementById("tab-btn-add");
  const btnList = document.getElementById("tab-btn-list");
  const btnExport = document.getElementById("tab-btn-export");

  btnAdd.addEventListener("click", () => mostrarAba(tabAdd, btnAdd));
  btnList.addEventListener("click", () => { mostrarAba(tabList, btnList); carregarVagas(); });
  btnExport.addEventListener("click", () => mostrarAba(tabExport, btnExport));

  function mostrarAba(abaAtiva, botaoAtivo) {
    [tabAdd, tabList, tabExport].forEach(aba => aba.classList.add("hidden"));
    [btnAdd, btnList, btnExport].forEach(btn => btn.classList.remove("active"));
    abaAtiva.classList.remove("hidden");
    botaoAtivo.classList.add("active");
  }

  const campos = ["empresa", "cargo", "link", "status", "anotacoes"];
  campos.forEach(id => {
    document.getElementById(id).addEventListener("input", salvarRascunho);
  });

  function salvarRascunho() {
    const rascunho = {};
    campos.forEach(id => rascunho[id] = document.getElementById(id).value);
    chrome.storage.local.set({ rascunhoForm: rascunho });
  }

  function restaurarRascunho() {
    chrome.storage.local.get("rascunhoForm", (result) => {
      if (result.rascunhoForm) {
        campos.forEach(id => {
          if (result.rascunhoForm[id] !== undefined) {
            document.getElementById(id).value = result.rascunhoForm[id];
          }
        });
      }
    });
  }

  function limparRascunho() {
    campos.forEach(id => {
      if (id === "status") document.getElementById(id).value = "Aplicado";
      else document.getElementById(id).value = "";
    });
    chrome.storage.local.remove("rascunhoForm");
  }

  // Capturar dados prevenindo runtime.lastError
  document.getElementById("btn-autofill").addEventListener("click", async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.id || tab.url.startsWith("chrome://")) return;

    try {
      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ["content.js"]
      });

      if (results && results[0] && results[0].result) {
        const data = results[0].result;
        if (data.empresa) document.getElementById("empresa").value = data.empresa;
        if (data.cargo) document.getElementById("cargo").value = data.cargo;
        if (data.link) document.getElementById("link").value = data.link;
        salvarRascunho();
      }
    } catch (err) {
      console.warn("Não foi possível acessar a página atual:", err);
    }
  });

  // Salvar Vaga com Validação Duplicada
  document.getElementById("btn-salvar").addEventListener("click", () => {
    const empresa = document.getElementById("empresa").value.trim();
    const cargo = document.getElementById("cargo").value.trim();
    const link = document.getElementById("link").value.trim();
    const status = document.getElementById("status").value;
    const anotacoes = document.getElementById("anotacoes").value.trim();

    if (!empresa || !cargo) {
      alert("Por favor, preencha Empresa e Cargo.");
      return;
    }

    chrome.storage.local.get({ vagas: [] }, (result) => {
      const vagas = result.vagas;

      const urlLimpo = link ? link.split("?")[0] : "";
      const jaExistePorUrl = urlLimpo && vagas.some(v => v.link && v.link.split("?")[0] === urlLimpo);
      const jaExistePorNome = vagas.some(v => 
        v.empresa.toLowerCase() === empresa.toLowerCase() && 
        v.cargo.toLowerCase() === cargo.toLowerCase()
      );

      if (jaExistePorUrl || jaExistePorNome) {
        if (!confirm("⚠️ Essa vaga já foi salva anteriormente! Deseja salvá-la novamente?")) {
          return;
        }
      }

      const novaVaga = {
        id: Date.now(),
        empresa,
        cargo,
        link,
        status,
        anotacoes,
        data: new Date().toLocaleDateString("pt-PT")
      };

      vagas.push(novaVaga);

      chrome.storage.local.set({ vagas }, () => {
        alert("Vaga salva com sucesso!");
        limparRascunho();
        carregarVagas();
      });
    });
  });

// Ouvinte para o campo de busca em tempo real
  document.getElementById("search-input").addEventListener("input", (e) => {
    const termo = e.target.value.toLowerCase().trim();
    carregarVagas(termo);
  });

  // Carregar e Exibir Vagas Salvas (com suporte a filtro)
  function carregarVagas(filtro = "") {
    chrome.storage.local.get({ vagas: [] }, (result) => {
      let vagas = result.vagas;
      
      // Filtrar por empresa ou cargo se houver algo digitado na busca
      if (filtro) {
        vagas = vagas.filter(v => 
          v.empresa.toLowerCase().includes(filtro) || 
          v.cargo.toLowerCase().includes(filtro)
        );
      }

      document.getElementById("total-count").innerText = `${result.vagas.length} vagas`;

      const container = document.getElementById("vagas-container");
      container.innerHTML = "";

      if (vagas.length === 0) {
        const mensagem = filtro 
          ? "Nenhuma vaga encontrada para essa busca." 
          : "Nenhuma vaga cadastrada.";
        container.innerHTML = `<p style="font-size: 12px; color: #64748b; text-align: center; padding: 16px 0;">${mensagem}</p>`;
        return;
      }

      vagas.slice().reverse().forEach((vaga) => {
        const card = document.createElement("div");
        card.className = "card";
        
        card.innerHTML = `
          <div class="card-head">
            <span class="card-title">${vaga.empresa}</span>
            <select class="status-select status-${vaga.status}" data-id="${vaga.id}" style="width: auto; padding: 2px 4px; font-size: 11px; font-weight: 600; background: transparent;">
              <option value="Aplicado" ${vaga.status === "Aplicado" ? "selected" : ""}>Aplicado</option>
              <option value="Triagem" ${vaga.status === "Triagem" ? "selected" : ""}>Triagem</option>
              <option value="Entrevista" ${vaga.status === "Entrevista" ? "selected" : ""}>Entrevista</option>
              <option value="Proposta" ${vaga.status === "Proposta" ? "selected" : ""}>Proposta</option>
              <option value="Rejeitado" ${vaga.status === "Rejeitado" ? "selected" : ""}>Rejeitado</option>
            </select>
          </div>
          <div style="color: #cbd5e1;">${vaga.cargo}</div>
          <div class="card-foot">
            <span>📅 ${vaga.data}</span>
            ${vaga.link ? `<a href="${vaga.link}" target="_blank" class="card-link">🔗 Ver Vaga</a>` : ""}
          </div>
          <button class="btn-del" data-id="${vaga.id}">🗑️</button>
        `;

        container.appendChild(card);
      });

      // Evento para atualizar o status diretamente no card da lista
      document.querySelectorAll(".status-select").forEach(select => {
        select.addEventListener("change", (e) => {
          const id = Number(e.target.getAttribute("data-id"));
          const novoStatus = e.target.value;
          atualizarStatusVaga(id, novoStatus);
        });
      });

      // Evento para deletar vaga
      document.querySelectorAll(".btn-del").forEach(btn => {
        btn.addEventListener("click", (e) => {
          const id = Number(e.target.getAttribute("data-id"));
          deletarVaga(id);
        });
      });
    });
  }

  // Função para atualizar o status da vaga existente
  function atualizarStatusVaga(id, novoStatus) {
    chrome.storage.local.get({ vagas: [] }, (result) => {
      const vagas = result.vagas.map(v => {
        if (v.id === id) v.status = novoStatus;
        return v;
      });
      chrome.storage.local.set({ vagas }, () => {
        const termoBusca = document.getElementById("search-input").value.toLowerCase().trim();
        carregarVagas(termoBusca);
      });
    });
  }

  function deletarVaga(id) {
    chrome.storage.local.get({ vagas: [] }, (result) => {
      const vagas = result.vagas.filter(v => v.id !== id);
      chrome.storage.local.set({ vagas }, () => carregarVagas());
    });
  }

  document.getElementById("btn-export-json").addEventListener("click", () => {
    chrome.storage.local.get({ vagas: [] }, (result) => {
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(result.vagas, null, 2));
      const downloadAnchor = document.createElement('a');
      downloadAnchor.setAttribute("href", dataStr);
      downloadAnchor.setAttribute("download", `apply_jobs_backup_${new Date().toISOString().slice(0,10)}.json`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
    });
  });

  document.getElementById("btn-import-json").addEventListener("change", (e) => {
    const fileReader = new FileReader();
    fileReader.onload = (event) => {
      try {
        const vagasImportadas = JSON.parse(event.target.result);
        if (Array.isArray(vagasImportadas)) {
          chrome.storage.local.set({ vagas: vagasImportadas }, () => {
            alert("Backup importado com sucesso!");
            carregarVagas();
          });
        }
      } catch (err) {
        alert("Erro ao ler o arquivo JSON.");
      }
    };
    fileReader.readAsText(e.target.files[0]);
  });
});
