// embed.js - Código do chatbot embedável

(function() {
    'use strict';
    
    // Verifica se já foi carregado para evitar duplicação
    if (window.ChatbotEmbedLoaded) {
        return;
    }
    window.ChatbotEmbedLoaded = true;

    // Pega o ID do usuário do atributo data do script
    const scriptTag = document.querySelector('script[data-user-id]');
    const userId = scriptTag ? scriptTag.getAttribute('data-user-id') : null;

    if (!userId) {
        console.error('Chatbot: ID de usuário não encontrado.');
        return;
    }

    // Detecta a URL base do servidor
    const scriptSrc = scriptTag.src;
    const baseUrl = scriptSrc.substring(0, scriptSrc.lastIndexOf('/'));

    // Carrega o CSS do chat
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = baseUrl + '/embed.css';
    document.head.appendChild(link);

    // Aguarda o DOM estar pronto
    function ready(fn) {
        if (document.readyState !== 'loading') {
            fn();
        } else {
            document.addEventListener('DOMContentLoaded', fn);
        }
    }

    ready(function() {
        initializeChatbot();
    });

    function initializeChatbot() {
        // Cria os elementos do chat
        const chatContainer = document.getElementById('chatbot-container');
        if (!chatContainer) {
            console.error('Chatbot: Elemento #chatbot-container não encontrado.');
            return;
        }

        chatContainer.innerHTML = `
            <div id="chatbot-bubble" class="chatbot-bubble">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" width="28" height="28">
                    <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z"></path>
                </svg>
                <div class="chatbot-notification" id="chatbot-notification">1</div>
            </div>
            <div id="chatbot-window" class="chatbot-window chatbot-hidden">
                <div class="chatbot-header">
                    <div class="chatbot-header-info">
                        <div class="chatbot-avatar">🤖</div>
                        <div class="chatbot-title">
                            <span class="chatbot-name">Assistente Virtual</span>
                            <span class="chatbot-status">Online</span>
                        </div>
                    </div>
                    <button id="chatbot-close" class="chatbot-close">&times;</button>
                </div>
                <div id="chatbot-body" class="chatbot-body">
                    <div class="chatbot-welcome">
                        <div class="chatbot-welcome-avatar">🤖</div>
                        <div class="chatbot-welcome-text">
                            <h3>Olá! 👋</h3>
                            <p>Como posso ajudá-lo hoje?</p>
                        </div>
                    </div>
                </div>
                <div class="chatbot-footer">
                    <div class="chatbot-input-container">
                        <input type="text" id="chatbot-input" class="chatbot-input" placeholder="Digite sua mensagem..." maxlength="1000">
                        <button id="chatbot-send" class="chatbot-send">
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" width="20" height="20">
                                <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"></path>
                            </svg>
                        </button>
                    </div>
                    <div class="chatbot-powered">
                        <span>Powered by OpenAI</span>
                    </div>
                </div>
            </div>
        `;

        // Referências aos elementos do DOM
        const chatBubble = document.getElementById('chatbot-bubble');
        const chatWindow = document.getElementById('chatbot-window');
        const closeBtn = document.getElementById('chatbot-close');
        const chatBody = document.getElementById('chatbot-body');
        const chatInput = document.getElementById('chatbot-input');
        const sendBtn = document.getElementById('chatbot-send');
        const notification = document.getElementById('chatbot-notification');
        
        let threadId = null; // Armazena o ID da thread da conversa atual
        let isOpen = false;
        let messageCount = 0;

        // Funções de UI
        function toggleChatWindow() {
            isOpen = !isOpen;
            if (isOpen) {
                chatWindow.classList.remove('chatbot-hidden');
                chatBubble.classList.add('chatbot-hidden');
                chatInput.focus();
                hideNotification();
            } else {
                chatWindow.classList.add('chatbot-hidden');
                chatBubble.classList.remove('chatbot-hidden');
            }
        }

        function showNotification() {
            notification.style.display = 'flex';
            notification.textContent = '1';
        }

        function hideNotification() {
            notification.style.display = 'none';
        }

        function addMessage(text, sender, isTyping = false) {
            const messageDiv = document.createElement('div');
            messageDiv.className = `chatbot-message chatbot-${sender}`;
            
            if (sender === 'assistant') {
                messageDiv.innerHTML = `
                    <div class="chatbot-message-avatar">🤖</div>
                    <div class="chatbot-message-content ${isTyping ? 'chatbot-typing' : ''}">
                        ${isTyping ? '<div class="chatbot-typing-indicator"><span></span><span></span><span></span></div>' : text}
                    </div>
                `;
            } else {
                messageDiv.innerHTML = `
                    <div class="chatbot-message-content">${text}</div>
                `;
            }
            
            // Remove mensagem de boas-vindas se for a primeira mensagem
            if (messageCount === 0) {
                const welcome = chatBody.querySelector('.chatbot-welcome');
                if (welcome) {
                    welcome.remove();
                }
            }
            
            chatBody.appendChild(messageDiv);
            chatBody.scrollTop = chatBody.scrollHeight;
            messageCount++;
            
            return messageDiv;
        }

        function updateMessage(messageElement, text) {
            const content = messageElement.querySelector('.chatbot-message-content');
            content.classList.remove('chatbot-typing');
            content.textContent = text;
        }

        function formatMessage(text) {
            // Converte quebras de linha em <br>
            return text.replace(/\n/g, '<br>');
        }

        // Função para enviar mensagem para o backend
        async function sendMessage() {
            const message = chatInput.value.trim();
            if (!message) return;

            addMessage(message, 'user');
            chatInput.value = '';
            chatInput.disabled = true;
            sendBtn.disabled = true;

            // Adiciona indicador de digitação
            const typingMessage = addMessage('', 'assistant', true);

            try {
                const response = await fetch(baseUrl + '/api/chat', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ userId, message, threadId })
                });

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(data.error || 'Erro ao obter resposta.');
                }
                
                threadId = data.threadId; // Atualiza o ID da thread
                
                // Remove indicador de digitação e adiciona resposta
                typingMessage.remove();
                const formattedResponse = formatMessage(data.response);
                const responseMessage = addMessage('', 'assistant');
                responseMessage.querySelector('.chatbot-message-content').innerHTML = formattedResponse;

                // Mostra notificação se a janela estiver fechada
                if (!isOpen) {
                    showNotification();
                }

            } catch (error) {
                typingMessage.remove();
                addMessage(`Desculpe, ocorreu um erro: ${error.message}`, 'assistant');
            } finally {
                chatInput.disabled = false;
                sendBtn.disabled = false;
                chatInput.focus();
            }
        }

        // Event Listeners
        chatBubble.addEventListener('click', toggleChatWindow);
        closeBtn.addEventListener('click', toggleChatWindow);
        sendBtn.addEventListener('click', sendMessage);
        
        chatInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
            }
        });

        // Previne que o chat interfira com eventos da página
        chatWindow.addEventListener('click', (e) => {
            e.stopPropagation();
        });

        chatBubble.addEventListener('click', (e) => {
            e.stopPropagation();
        });

        // Inicialização
        hideNotification();
        
        // Adiciona animação de entrada após um pequeno delay
        setTimeout(() => {
            chatBubble.classList.add('chatbot-animate-in');
        }, 500);
    }
})();

