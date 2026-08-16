// DOM Elements
const splashScreen = document.getElementById('splashScreen');
const mainApp = document.getElementById('mainApp');
const conversationsScreen = document.getElementById('conversationsScreen');
const chatMessages = document.getElementById('chatMessages');
const messageInput = document.getElementById('messageInput');
const sendBtn = document.getElementById('sendBtn');
const micBtn = document.getElementById('micBtn');
const conversationsToggle = document.getElementById('conversationsToggle');
const backBtn = document.getElementById('backBtn');
const newChatBtnScreen = document.getElementById('newChatBtnScreen');
const conversationsListFullscreen = document.getElementById('conversationsListFullscreen');
const welcomeMessage = document.getElementById('welcomeMessage');
const quickOptionsContainer = document.getElementById('quickOptionsContainer');

// State
let currentConversationId = null;
let conversations = {};
let sessionId = localStorage.getItem('viva_session_id') || null;
let isLoading = false;
let isRecording = false;
let recognition = null;

// Quick option prompts
const quickOptionPrompts = {
    summarize: 'أنا أريد تلخيص نص. يرجى تلخيص النص التالي بشكل مختصر وواضح:\n\n',
    email: 'أنا أريد كتابة رسالة بريد إلكتروني احترافية. يرجى كتابة رسالة بريد إلكترونية بناءً على المعلومات التالية:\n\n',
    code: 'أنا أريد كود برمجي. يرجى كتابة كود احترافي وفعال لـ:\n\n'
};

// Initialize Speech Recognition
function initSpeechRecognition() {
    window.SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    
    if (window.SpeechRecognition) {
        recognition = new SpeechRecognition();
        recognition.interimResults = true;
        recognition.lang = 'ar-SA'; // Set language to Arabic
        
        recognition.addEventListener('result', e => {
            const transcript = Array.from(e.results)
                .map(result => result[0])
                .map(result => result.transcript)
                .join('');
            
            messageInput.value = transcript;
            messageInput.style.height = 'auto';
            messageInput.style.height = Math.min(messageInput.scrollHeight, 200) + 'px';
        });
        
        recognition.addEventListener('end', () => {
            if (isRecording) {
                recognition.start();
            }
        });
        
        recognition.addEventListener('error', (event) => {
            console.error('Speech recognition error:', event.error);
            stopRecording();
        });
    } else {
        micBtn.style.display = 'none'; // Hide mic if not supported
        console.warn('Speech recognition not supported in this browser.');
    }
}

function startRecording() {
    if (!recognition) initSpeechRecognition();
    if (recognition) {
        isRecording = true;
        micBtn.classList.add('recording');
        micBtn.innerHTML = '<span class="mic-icon">⏹️</span>';
        recognition.start();
    }
}

function stopRecording() {
    isRecording = false;
    micBtn.classList.remove('recording');
    micBtn.innerHTML = '<span class="mic-icon">🎤</span>';
    if (recognition) {
        recognition.stop();
    }
}

// Initialize
window.addEventListener('load', () => {
    initSpeechRecognition();
    // Hide splash screen after 3 seconds
    setTimeout(() => {
        splashScreen.style.display = 'none';
        mainApp.classList.remove('hidden');
        mainApp.style.display = 'flex';
    }, 3000);

    // Initialize session
    if (!sessionId) {
        sessionId = crypto.randomUUID ? crypto.randomUUID() : 'session_' + Date.now();
        localStorage.setItem('viva_session_id', sessionId);
    }

    // Load conversations
    loadConversations();
    
    // Create first conversation if none exist
    if (Object.keys(conversations).length === 0) {
        createNewConversation();
    } else {
        // Load the last conversation
        const lastConvId = Object.keys(conversations)[Object.keys(conversations).length - 1];
        switchConversation(lastConvId);
    }
});

// Toggle conversations screen
conversationsToggle.addEventListener('click', () => {
    conversationsScreen.classList.remove('hidden');
});

backBtn.addEventListener('click', () => {
    conversationsScreen.classList.add('hidden');
});

// Create new conversation
function createNewConversation() {
    // Check if current conversation is empty
    if (currentConversationId) {
        const currentConv = conversations[currentConversationId];
        if (currentConv && currentConv.messages.length === 0) {
            alert('أنت في محادثة جديدة بالفعل');
            return;
        }
    }

    const conversationId = 'conv_' + Date.now();
    conversations[conversationId] = {
        id: conversationId,
        title: 'محادثة جديدة',
        messages: [],
        createdAt: new Date()
    };
    
    currentConversationId = conversationId;
    saveConversations();
    
    // Clear chat
    chatMessages.innerHTML = '';
    welcomeMessage.classList.remove('hidden');
    quickOptionsContainer.classList.remove('hidden');
    messageInput.value = '';
    conversationsScreen.classList.add('hidden');
    
    // Update list
    renderConversationsList();
}

// Load conversations from localStorage
function loadConversations() {
    const saved = localStorage.getItem('viva_conversations');
    if (saved) {
        try {
            conversations = JSON.parse(saved);
        } catch (e) {
            conversations = {};
        }
    }
    
    renderConversationsList();
}

// Save conversations to localStorage
function saveConversations() {
    localStorage.setItem('viva_conversations', JSON.stringify(conversations));
}

// Render conversations list
function renderConversationsList() {
    conversationsListFullscreen.innerHTML = '';
    
    Object.values(conversations).forEach(conv => {
        const row = document.createElement('div');
        row.className = 'conversation-row';

        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'conversation-item-fullscreen' + (conv.id === currentConversationId ? ' active' : '');
        item.textContent = conv.title;
        item.title = 'فتح المحادثة';
        item.onclick = () => {
            switchConversation(conv.id);
            conversationsScreen.classList.add('hidden');
        };

        const deleteBtn = document.createElement('button');
        deleteBtn.type = 'button';
        deleteBtn.className = 'delete-conversation-btn';
        deleteBtn.title = 'حذف المحادثة بالكامل';
        deleteBtn.setAttribute('aria-label', `حذف المحادثة: ${conv.title}`);
        deleteBtn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>';
        deleteBtn.onclick = (event) => {
            event.stopPropagation();
            deleteConversation(conv.id);
        };

        row.appendChild(item);
        row.appendChild(deleteBtn);
        conversationsListFullscreen.appendChild(row);
    });
}

// Delete a conversation completely after confirmation
function deleteConversation(conversationId) {
    const conversation = conversations[conversationId];
    if (!conversation) return;

    const confirmed = window.confirm(`هل أنت متأكد من حذف المحادثة «${conversation.title}» بالكامل؟ لا يمكن التراجع عن هذا الإجراء.`);
    if (!confirmed) return;

    delete conversations[conversationId];
    saveConversations();

    if (currentConversationId === conversationId) {
        currentConversationId = null;
        const remainingIds = Object.keys(conversations);
        if (remainingIds.length > 0) {
            switchConversation(remainingIds[remainingIds.length - 1]);
        } else {
            createNewConversation();
        }
    } else {
        renderConversationsList();
    }
}

// Switch conversation
function switchConversation(conversationId) {
    currentConversationId = conversationId;
    const conversation = conversations[conversationId];
    
    // Clear and reload messages
    chatMessages.innerHTML = '';
    welcomeMessage.classList.toggle('hidden', conversation.messages.length > 0);
    quickOptionsContainer.classList.toggle('hidden', conversation.messages.length > 0);
    
    conversation.messages.forEach(msg => {
        displayMessage(msg.text, msg.sender, msg.type);
    });
    
    renderConversationsList();
}

// Copy to clipboard function
function copyToClipboard(text, button) {
    navigator.clipboard.writeText(text).then(() => {
        const originalText = button.innerHTML;
        button.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"></polyline></svg><span>تم</span>';
        button.classList.add('copied');
        
        setTimeout(() => {
            button.innerHTML = originalText;
            button.classList.remove('copied');
        }, 2000);
    }).catch(err => {
        console.error('Failed to copy:', err);
    });
}

// Display message
function displayMessage(text, sender, type = 'text') {
    const messageDiv = document.createElement('div');
    messageDiv.className = 'message ' + sender;
    
    const contentDiv = document.createElement('div');
    contentDiv.className = 'message-content';
    
    if (type === 'image') {
        const img = document.createElement('img');
        img.src = text;
        img.style.maxWidth = '100%';
        img.style.borderRadius = '8px';
        contentDiv.appendChild(img);
    } else {
        // Process text to add line breaks before and after code blocks
        let processedText = text;
        
        // Add line breaks around code blocks
        processedText = processedText.replace(/<code>/g, '</p><code>');
        processedText = processedText.replace(/<\/code>/g, '</code><p>');
        
        contentDiv.innerHTML = processedText;
        
        // Find and enhance code blocks
        setTimeout(() => {
            const codeBlocks = contentDiv.querySelectorAll('code');
            codeBlocks.forEach((codeBlock) => {
                // Check if already wrapped
                if (codeBlock.parentElement.classList.contains('code-block')) {
                    return;
                }
                
                const codeContent = codeBlock.textContent.trim();
                const codeWrapper = document.createElement('div');
                codeWrapper.className = 'code-block';
                
                const codeHeader = document.createElement('div');
                codeHeader.className = 'code-header';
                
                const codeLanguage = document.createElement('span');
                codeLanguage.className = 'code-language';
                codeLanguage.textContent = 'code';
                
                const codeCopyBtn = document.createElement('button');
                codeCopyBtn.className = 'code-copy-btn';
                codeCopyBtn.textContent = 'نسخ';
                codeCopyBtn.onclick = () => copyToClipboard(codeContent, codeCopyBtn);
                
                codeHeader.appendChild(codeLanguage);
                codeHeader.appendChild(codeCopyBtn);
                
                const codeContentDiv = document.createElement('div');
                codeContentDiv.className = 'code-content';
                codeContentDiv.innerHTML = '<code>' + codeContent + '</code>';
                
                codeWrapper.appendChild(codeHeader);
                codeWrapper.appendChild(codeContentDiv);
                
                codeBlock.parentElement.replaceChild(codeWrapper, codeBlock.parentElement);
            });
        }, 0);
    }
    
    messageDiv.appendChild(contentDiv);
    
    // Add copy button for AI messages (not images)
    if (sender === 'ai' && type !== 'image') {
        const actionsDiv = document.createElement('div');
        actionsDiv.className = 'message-actions';
        
        const copyBtn = document.createElement('button');
        copyBtn.className = 'copy-btn';
        copyBtn.title = 'نسخ الرسالة';
        copyBtn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path><rect x="8" y="2" width="8" height="4" rx="1" ry="1"></rect></svg><span>نسخ</span>';
        copyBtn.onclick = () => copyToClipboard(text, copyBtn);
        
        actionsDiv.appendChild(copyBtn);
        messageDiv.appendChild(actionsDiv);
    }
    
    chatMessages.appendChild(messageDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

// Show loading state
function showLoading() {
    isLoading = true;
    sendBtn.classList.add('loading');
    sendBtn.innerHTML = '<div class="loading-dots"><div class="loading-dot"></div><div class="loading-dot"></div><div class="loading-dot"></div></div>';
    messageInput.disabled = true;
}

// Hide loading state
function hideLoading() {
    isLoading = false;
    sendBtn.classList.remove('loading');
    sendBtn.innerHTML = '<span class="send-icon">➤</span>';
    messageInput.disabled = false;
}

// Check if message is image generation request
function isImageRequest(text) {
    const keywords = ['صورة', 'رسمة', 'صورة', 'صور', 'ارسم', 'اعمل صورة', 'توليد صورة', 'generate image', 'draw', 'create image'];
    return keywords.some(keyword => text.toLowerCase().includes(keyword));
}

// Send message
async function sendMessage(message = null) {
    if (isLoading) return;
    
    const text = message || messageInput.value.trim();
    
    if (!text) return;
    
    // Hide welcome section
    welcomeMessage.classList.add('hidden');
    quickOptionsContainer.classList.add('hidden');
    
    // Add user message
    displayMessage(text, 'user');
    messageInput.value = '';
    messageInput.style.height = 'auto';
    
    // Save to conversation
    const conversation = conversations[currentConversationId];
    conversation.messages.push({ text, sender: 'user', type: 'text' });
    
    // Update title if first message
    if (conversation.messages.length === 1) {
        const title = text.substring(0, 30) + (text.length > 30 ? '...' : '');
        updateConversationTitle(currentConversationId, title);
    }
    
    // Show loading state
    showLoading();
    
    // Check if it's an image generation request
    if (isImageRequest(text)) {
        try {
            const response = await fetch('/api/generate-image', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ prompt: text })
            });
            
            const data = await response.json();
            hideLoading();
            
            if (data.success && data.image) {
                displayMessage(data.image, 'ai', 'image');
                displayMessage(data.message, 'ai', 'text');
                
                conversation.messages.push({ text: data.image, sender: 'ai', type: 'image' });
                conversation.messages.push({ text: data.message, sender: 'ai', type: 'text' });
            } else {
                displayMessage(data.message || '❌ فشل توليد الصورة', 'ai');
                conversation.messages.push({ text: data.message, sender: 'ai', type: 'text' });
            }
        } catch (error) {
            hideLoading();
            displayMessage('⚠️ حدث خطأ في توليد الصورة', 'ai');
            conversation.messages.push({ text: '⚠️ حدث خطأ في توليد الصورة', sender: 'ai', type: 'text' });
            console.error('Error:', error);
        }
    } else {
        // Regular chat
        try {
            const response = await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    message: text,
                    session_id: sessionId
                })
            });
            
            const data = await response.json();
            
            if (data.session_id) {
                sessionId = data.session_id;
                localStorage.setItem('viva_session_id', sessionId);
            }
            
            hideLoading();
            
            // Display AI response
            const aiResponse = data.response || 'عذراً، حدث خطأ في الاتصال.';
            displayMessage(aiResponse, 'ai');
            
            // Save to conversation
            conversation.messages.push({ text: aiResponse, sender: 'ai', type: 'text' });
            saveConversations();
            
        } catch (error) {
            hideLoading();
            displayMessage('⚠️ حدث خطأ في الاتصال، حاول مرة أخرى.', 'ai');
            console.error('Error:', error);
        }
    }
    
    saveConversations();
}

// Update conversation title
function updateConversationTitle(conversationId, title) {
    if (conversations[conversationId]) {
        conversations[conversationId].title = title;
        saveConversations();
        renderConversationsList();
    }
}

// Event listeners
sendBtn.addEventListener('click', () => {
    if (isRecording) stopRecording();
    sendMessage();
});

micBtn.addEventListener('click', () => {
    if (isRecording) {
        stopRecording();
    } else {
        startRecording();
    }
});

messageInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !isLoading) {
        e.preventDefault();
        sendMessage();
    }
});

messageInput.addEventListener('input', () => {
    messageInput.style.height = 'auto';
    messageInput.style.height = Math.min(messageInput.scrollHeight, 200) + 'px';
});

newChatBtnScreen.addEventListener('click', createNewConversation);

// Quick option buttons
document.querySelectorAll('.quick-option').forEach(btn => {
    btn.addEventListener('click', () => {
        const option = btn.dataset.option;
        const prompt = quickOptionPrompts[option];
        messageInput.value = prompt;
        messageInput.focus();
        messageInput.style.height = 'auto';
        messageInput.style.height = Math.min(messageInput.scrollHeight, 200) + 'px';
    });
});

// Auto-save conversations every 2 seconds
setInterval(() => {
    saveConversations();
}, 2000);
