// Elementos do DOM
const tabBtns = document.querySelectorAll('.tab-btn');
const tabContents = document.querySelectorAll('.tab-content');
const generateBtn = document.getElementById('generateBtn');
const createBtn = document.getElementById('createBtn');
const copyBtn = document.getElementById('copyBtn');
const resultDiv = document.getElementById('result');
const errorDiv = document.getElementById('error');
const embedCodePre = document.getElementById('embedCode');
const errorMessage = document.getElementById('errorMessage');

// Elementos do formulário - Assistente Existente
const apiKeyInput = document.getElementById('apiKey');
const assistantIdInput = document.getElementById('assistantId');

// Elementos do formulário - Criar Assistente
const createApiKeyInput = document.getElementById('createApiKey');
const assistantNameInput = document.getElementById('assistantName');
const assistantInstructionsInput = document.getElementById('assistantInstructions');
const assistantModelSelect = document.getElementById('assistantModel');

// Gerenciamento de Tabs
tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        const targetTab = btn.getAttribute('data-tab');
        
        // Remove active de todos os botões e conteúdos
        tabBtns.forEach(b => b.classList.remove('active'));
        tabContents.forEach(content => content.classList.remove('active'));
        
        // Adiciona active ao botão clicado e conteúdo correspondente
        btn.classList.add('active');
        document.getElementById(`${targetTab}-tab`).classList.add('active');
        
        // Limpa resultados e erros ao trocar de tab
        hideResults();
    });
});

// Função para mostrar loading
function showLoading(button) {
    const btnText = button.querySelector('.btn-text');
    const spinner = button.querySelector('.loading-spinner');
    
    btnText.style.opacity = '0.7';
    spinner.classList.remove('hidden');
    button.disabled = true;
}

// Função para esconder loading
function hideLoading(button) {
    const btnText = button.querySelector('.btn-text');
    const spinner = button.querySelector('.loading-spinner');
    
    btnText.style.opacity = '1';
    spinner.classList.add('hidden');
    button.disabled = false;
}

// Função para mostrar erro
function showError(message) {
    errorMessage.textContent = message;
    errorDiv.classList.remove('hidden');
    resultDiv.classList.add('hidden');
    
    // Scroll para o erro
    errorDiv.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

// Função para mostrar resultado
function showResult(embedCode) {
    embedCodePre.textContent = embedCode;
    resultDiv.classList.remove('hidden');
    errorDiv.classList.add('hidden');
    
    // Scroll para o resultado
    resultDiv.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

// Função para esconder resultados
function hideResults() {
    resultDiv.classList.add('hidden');
    errorDiv.classList.add('hidden');
}

// Validação de API Key
function validateApiKey(apiKey) {
    if (!apiKey || !apiKey.trim()) {
        return 'API Key é obrigatória.';
    }
    if (!apiKey.startsWith('sk-')) {
        return 'API Key deve começar com "sk-".';
    }
    if (apiKey.length < 20) {
        return 'API Key parece ser muito curta.';
    }
    return null;
}

// Validação de Assistant ID
function validateAssistantId(assistantId) {
    if (!assistantId || !assistantId.trim()) {
        return 'Assistant ID é obrigatório.';
    }
    if (!assistantId.startsWith('asst_')) {
        return 'Assistant ID deve começar com "asst_".';
    }
    return null;
}

// Event Listener - Gerar código com assistente existente
generateBtn.addEventListener('click', async () => {
    const apiKey = apiKeyInput.value.trim();
    const assistantId = assistantIdInput.value.trim();

    // Validações
    const apiKeyError = validateApiKey(apiKey);
    if (apiKeyError) {
        showError(apiKeyError);
        return;
    }

    const assistantIdError = validateAssistantId(assistantId);
    if (assistantIdError) {
        showError(assistantIdError);
        return;
    }

    showLoading(generateBtn);

    try {
        const response = await fetch('/api/setup', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ apiKey, assistantId })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Ocorreu um erro no servidor.');
        }

        showResult(data.embedCode);

    } catch (err) {
        showError(err.message);
    } finally {
        hideLoading(generateBtn);
    }
});

// Event Listener - Criar novo assistente
createBtn.addEventListener('click', async () => {
    const apiKey = createApiKeyInput.value.trim();
    const name = assistantNameInput.value.trim();
    const instructions = assistantInstructionsInput.value.trim();
    const model = assistantModelSelect.value;

    // Validações
    const apiKeyError = validateApiKey(apiKey);
    if (apiKeyError) {
        showError(apiKeyError);
        return;
    }

    if (!name) {
        showError('Nome do assistente é obrigatório.');
        return;
    }

    if (!instructions) {
        showError('Instruções do assistente são obrigatórias.');
        return;
    }

    if (instructions.length < 10) {
        showError('Instruções devem ter pelo menos 10 caracteres.');
        return;
    }

    showLoading(createBtn);

    try {
        // Primeiro, cria o assistente
        const createResponse = await fetch('/api/create-assistant', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ apiKey, name, instructions, model })
        });

        const createData = await createResponse.json();

        if (!createResponse.ok) {
            throw new Error(createData.error || 'Erro ao criar assistente.');
        }

        // Depois, gera o código de embed
        const setupResponse = await fetch('/api/setup', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ apiKey, assistantId: createData.assistantId })
        });

        const setupData = await setupResponse.json();

        if (!setupResponse.ok) {
            throw new Error(setupData.error || 'Erro ao gerar código de embed.');
        }

        showResult(setupData.embedCode);

    } catch (err) {
        showError(err.message);
    } finally {
        hideLoading(createBtn);
    }
});

// Event Listener - Copiar código
copyBtn.addEventListener('click', async () => {
    try {
        await navigator.clipboard.writeText(embedCodePre.textContent);
        
        const copyText = copyBtn.querySelector('.copy-text');
        const copySuccess = copyBtn.querySelector('.copy-success');
        
        copyText.classList.add('hidden');
        copySuccess.classList.remove('hidden');
        
        setTimeout(() => {
            copyText.classList.remove('hidden');
            copySuccess.classList.add('hidden');
        }, 2000);
        
    } catch (err) {
        // Fallback para navegadores mais antigos
        const textArea = document.createElement('textarea');
        textArea.value = embedCodePre.textContent;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
        
        copyBtn.textContent = 'Copiado!';
        setTimeout(() => {
            copyBtn.innerHTML = '<span class="copy-text">Copiar Código</span><span class="copy-success hidden">✓ Copiado!</span>';
        }, 2000);
    }
});

// Adiciona eventos de Enter nos inputs
apiKeyInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') assistantIdInput.focus();
});

assistantIdInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') generateBtn.click();
});

createApiKeyInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') assistantNameInput.focus();
});

assistantNameInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') assistantInstructionsInput.focus();
});

assistantInstructionsInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter' && e.ctrlKey) createBtn.click();
});

