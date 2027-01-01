import { Config } from '../phone_config.js';
import { PhoneAPI } from '../phone_api.js';
import { PhoneUI } from '../phone_ui.js';

export const ChatEngine = {
    currentMsgIndex: -1,

    async _safeSaveData() {
        if (!Config?.phoneData) return false;
        const payload = JSON.stringify(Config.phoneData);

        try {
            if (window.PhoneAPI?.LocalDB) {
                await window.PhoneAPI.LocalDB.set('full_phone_data', payload);
                try { localStorage.removeItem('phone_data'); } catch {}
                return true;
            }
        } catch (idbErr) {
            console.error('IndexedDB 保存聊天记录失败：', idbErr);
        }

        try {
            localStorage.setItem('phone_data', payload);
            return true;
        } catch (localErr) {
            console.error('聊天记录保存失败：', localErr);
            return false;
        }
    },

    getRealIndex(index) {
        const roleId = Config?.currentContactId;
        const items = Config?.phoneData?.[roleId]?.wechat?.items || [];
        const start = Number(window.ChatUI?._chatRenderStartIndex);
        if (Number.isInteger(start) && start >= 0 && start <= items.length) {
            return Math.min(items.length - 1, start + Number(index));
        }
        return Number(index);
    },

    cleanStuckTyping() {
        let changed = false;
        if (!Config?.phoneData) return;
        for (const roleId in Config.phoneData) {
            const target = Config.phoneData[roleId]?.wechat;
            if (target && Array.isArray(target.items)) {
                const initLen = target.items.length;
                target.items = target.items.filter(i => i.sender !== 'typing');
                if (target.items.length !== initLen) changed = true;
            }
        }

        if (changed) {
            this._safeSaveData();
            if (PhoneUI) PhoneUI.renderAppContent?.('wechat');
            PhoneAPI?.showToast?.('✅ 已清除卡死的输入状态！');
            return;
        }
        PhoneAPI?.showToast?.('当前没有卡死的状态。');
    },

    openMsgMenu(index, sender) {
        this.currentMsgIndex = index;
        const bg = document.getElementById('action-bg');
        const sheet = document.getElementById('action-sheet');
        if (bg) bg.classList.add('show');
        if (sheet) sheet.classList.add('show');
        const btnRegen = document.getElementById('btn-regen');
        if (btnRegen) btnRegen.style.display = sender === 'other' ? 'flex' : 'none';
    },

    closeMsgMenu() {
        const bg = document.getElementById('action-bg');
        const sheet = document.getElementById('action-sheet');
        if (bg) bg.classList.remove('show');
        if (sheet) sheet.classList.remove('show');
    },

    sendImageMsg() {
        this.closeMsgMenu();
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*';
        input.onchange = async (e) => {
            const file = e.target.files[0];
            if (!file) return;
            PhoneAPI.showToast('🖼️ 图片处理与压缩中...');
            const reader = new FileReader();
            reader.onload = (event) => {
                const img = new Image();
                img.onload = () => {
                    const canvas = document.createElement('canvas');
                    let width = img.width; 
                    let height = img.height; 
                    const MAX_SIZE = 500;
                    if (width > height && width > MAX_SIZE) { 
                        height = Math.round(height * (MAX_SIZE / width)); 
                        width = MAX_SIZE; 
                    } else if (height > MAX_SIZE) { 
                        width = Math.round(width * (MAX_SIZE / height)); 
                        height = MAX_SIZE; 
                    }
                    canvas.width = width; 
                    canvas.height = height;
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0, width, height);
                    
                    let base64Url = canvas.toDataURL('image/webp', 0.6);
                    if (!base64Url.startsWith('data:image/webp')) {
                        base64Url = canvas.toDataURL('image/jpeg', 0.6);
                    }

                    const roleId = Config?.currentContactId;
                    if (!Config.phoneData[roleId]) Config.phoneData[roleId] = {};
                    if (!Config.phoneData[roleId].wechat) Config.phoneData[roleId].wechat = { items: [] };
                    const now = new Date();
                    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
                    const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
                    
                    Config.phoneData[roleId].wechat.items.push({ sender: 'me', content: `![图片](${base64Url})`, time: timeStr, date: dateStr });
                    this._safeSaveData();
                    PhoneUI.renderAppContent('wechat');
                };
                img.src = event.target.result;
            };
            reader.readAsDataURL(file);
        };
        input.click();
    },

    sendFileMsg() {
        this.closeMsgMenu();
        const input = document.createElement('input');
        input.type = 'file';
        input.onchange = (e) => {
            const file = e.target.files[0];
            if (!file) return;
            if (file.type.startsWith('image/')) { PhoneAPI.showToast('图片请使用【发图片】功能哦！'); return; }
            PhoneAPI.showToast(`📁 正在发送文件: ${file.name}...`);
            const roleId = Config?.currentContactId;
            if (!Config.phoneData[roleId]) Config.phoneData[roleId] = {};
            if (!Config.phoneData[roleId].wechat) Config.phoneData[roleId].wechat = { items: [] };
            const chatItems = Config.phoneData[roleId].wechat.items;
            const now = new Date();
            const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
            const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
            const isText = file.type.startsWith('text/') || file.name.endsWith('.md') || file.name.endsWith('.json') || file.name.endsWith('.csv');
            if (isText && file.size < 100 * 1024) {
                const reader = new FileReader();
                reader.onload = (event) => {
                    const content = event.target.result;
                    chatItems.push({ sender: 'me', content: `📁 [发送了文件: ${file.name}]\n\n文件内容如下：\n\n\`\`\`\n${content}\n\`\`\``, time: timeStr, date: dateStr });
                    this._safeSaveData();
                    PhoneUI.renderAppContent('wechat');
                };
                reader.readAsText(file);
            } else {
                const sizeMB = (file.size / 1024 / 1024).toFixed(2);
                chatItems.push({ sender: 'me', content: `📁 [发送了文件: ${file.name}] (大小: ${sizeMB}MB)\n\n【系统提示】：用户向你发送了一份文件。由于跨次元限制，内容暂时不能直接展开。`, time: timeStr, date: dateStr });
                this._safeSaveData();
                PhoneUI.renderAppContent('wechat');
            }
        };
        input.click();
    },

    sendSticker(name, url) {
        const panel = document.getElementById('sticker-panel');
        if (panel) panel.classList.remove('show');
        const roleId = Config?.currentContactId;
        if (!Config.phoneData[roleId]) Config.phoneData[roleId] = {};
        if (!Config.phoneData[roleId].wechat) Config.phoneData[roleId].wechat = { items: [] };
        const content = `[发送了表情包：${name}]\n![${name}](${url})`;
        
        const now = new Date();
        const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        
        Config.phoneData[roleId].wechat.items.push({ sender: 'me', content, time: timeStr, date: dateStr });
        this._safeSaveData();
        PhoneUI.renderAppContent?.('wechat');
    },

    async favoriteMsg() {
        this.closeMsgMenu();
        if (this.currentMsgIndex < 0) return;
        const roleId = Config?.currentContactId;
        const msg = Config?.phoneData?.[roleId]?.wechat?.items?.[this.getRealIndex(this.currentMsgIndex)];
        if (!msg) return;
        const selectedText = await PhoneUI.showCustomPrompt('⭐ 请精简你要收藏的句子：', msg.content);
        if (selectedText && selectedText.trim() !== '') {
            PhoneAPI.saveFavorite(selectedText.trim(), '线上微信', msg.sender);
        }
    },

    async editMsg() {
        this.closeMsgMenu();
        if (this.currentMsgIndex < 0) return;
        const roleId = Config?.currentContactId;
        const item = Config?.phoneData?.[roleId]?.wechat?.items?.[this.getRealIndex(this.currentMsgIndex)];
        if (!item) return;
        const newText = await PhoneUI.showCustomPrompt('✏️ 编辑消息：', item.content);
        if (newText !== null && newText.trim() !== '') {
            item.content = newText.trim();
            PhoneUI.renderAppContent?.('wechat');
            this._safeSaveData();
            PhoneAPI.showToast('✅ 修改成功');
        }
    },

    deleteMsg() {
        this.closeMsgMenu();
        if (this.currentMsgIndex < 0) return;
        const roleId = Config?.currentContactId;
        const realIndex = this.getRealIndex(this.currentMsgIndex);
        if (Config?.phoneData?.[roleId]?.wechat?.items) {
            Config.phoneData[roleId].wechat.items.splice(realIndex, 1);
            PhoneUI.renderAppContent?.('wechat');
            this._safeSaveData();
            PhoneAPI.showToast('🗑️ 消息已删除');
        }
    },

    regenMsg() {
        this.closeMsgMenu();
        if (this.currentMsgIndex < 0) return;
        const roleId = Config?.currentContactId;
        const realIndex = this.getRealIndex(this.currentMsgIndex);
        if (Config?.phoneData?.[roleId]?.wechat?.items) {
            Config.phoneData[roleId].wechat.items.splice(realIndex);
            this._safeSaveData();
            PhoneUI.renderAppContent?.('wechat'); 
            this.sendChatMessage(true);
        }
    },

    sendUserMsgOnly() {
        const inputEl = document.getElementById('chat-input');
        if (!inputEl) return;
        const text = inputEl.value.trim();
        if (!text) return;

        const roleId = Config?.currentContactId;
        if (!Config.phoneData[roleId]) Config.phoneData[roleId] = {};
        if (!Config.phoneData[roleId].wechat) Config.phoneData[roleId].wechat = { items: [] };
        const chatItems = Config.phoneData[roleId].wechat.items;
        
        const now = new Date();
        const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        
        chatItems.push({ sender: 'me', content: text, time: timeStr, date: dateStr });
        inputEl.value = '';
        PhoneUI.renderAppContent?.('wechat');
        this._safeSaveData();
    },

    async _buildOmbreMemoryContext(lastUserMessage = '') {
        if (!window.MemoryEngine?.breath) return '';

        try {
            const { pinned, recalled, selfConcepts } = await window.MemoryEngine.breath(lastUserMessage);
            const lines = [];

            // 1. 自我认知与内在立场（I）
            if (selfConcepts && selfConcepts.length > 0) {
                lines.push('【自我认知与内在立场（从经历与梦境中沉淀出的属于“我”的认知，非外部指令）】：');
                selfConcepts.forEach(b => {
                    lines.push(`- [自我法则] ${b.content}`);
                });
                lines.push('');
            }

            // 2. 核心准则（上限 20，不可动摇的底色）
            if (pinned && pinned.length > 0) {
                lines.push('【心底核心准则（你不可动摇的底色与基石）】：');
                pinned.forEach(b => {
                    const why = b.why_remembered ? `（心境：${b.why_remembered}）` : '';
                    lines.push(`- [核心记忆] ${b.content} ${why}`);
                });
                lines.push('');
            }

            // 3. 动态浮现碎片（结合话题向量共鸣与衰减状态）
            if (recalled && recalled.length > 0) {
                lines.push('【被当前话题触动而浮现的记忆碎片（自然联想，不可刻意向对方背诵）】：');
                recalled.forEach(b => {
                    const why = b.why_remembered ? `（留存心境：${b.why_remembered}）` : '';
                    const statusTag = b.resolved ? ' [已沉淀往事]' : '';
                    lines.push(`- [浮现印记 ${b.created || ''}${statusTag}] ${b.content} ${why}`);
                });
                lines.push('');
            }

            if (lines.length === 0) return '';

            return `【Ombre 记忆神经层（已深深印刻在你心底的回忆与立场）】：\n` +
                   lines.join('\n') +
                   `（提示：上述是你真实的经历、心理痕迹与自我认知。标记为[已沉淀往事]的表示心中已经翻篇释怀。请将其作为真实感受自然融入，切勿像背书一样向对方复述“我记着…”）。\n\n`;
        } catch (err) {
            console.warn('[Ombre Memory Breath Error]', err);
            return '';
        }
    },

    _splitIntoChatBubbles(text) {
        if (!text) return [];
        
        if (text.includes('```')) {
            const parts = [];
            const regex = /(```[\s\S]*?```)/g;
            let lastIndex = 0;
            let match;
            while ((match = regex.exec(text)) !== null) {
                const before = text.slice(lastIndex, match.index);
                if (before) {
                    parts.push(...before.split(/\n+/).map(s => s.trim()).filter(Boolean));
                }
                parts.push(match[1].trim());
                lastIndex = regex.lastIndex;
            }
            const after = text.slice(lastIndex);
            if (after) {
                parts.push(...after.split(/\n+/).map(s => s.trim()).filter(Boolean));
            }
            return parts.filter(Boolean);
        }

        let rawLines = text.split(/\n+/).map(s => s.trim()).filter(Boolean);
        const result = [];
        for (const line of rawLines) {
            if (line.length > 150 && !line.includes('```')) {
                const subParts = line.split(/(?<=[。！？!?~…])\s*/).filter(Boolean);
                result.push(...subParts);
            } else {
                result.push(line);
            }
        }
        return result.length ? result : [text];
    },

    async sendChatMessage(isRegen = false) {
        const roleId = Config?.currentContactId;
        if (!Config.phoneData[roleId]) Config.phoneData[roleId] = {};
        if (!Config.phoneData[roleId].wechat) Config.phoneData[roleId].wechat = { items: [] };
        const chatItems = Config.phoneData[roleId].wechat.items;
        
        const now = new Date();
        const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

        let latestUserText = '';
        if (!isRegen) {
            const inputEl = document.getElementById('chat-input');
            if (inputEl) {
                const text = inputEl.value.trim();
                if (text) {
                    chatItems.push({ sender: 'me', content: text, time: timeStr, date: dateStr });
                    inputEl.value = '';
                    latestUserText = text;
                }
            }
        }

        if (!isRegen && chatItems.length === 0) return;

        if (!latestUserText) {
            for (let i = chatItems.length - 1; i >= 0; i--) {
                if (chatItems[i].sender === 'me') {
                    latestUserText = chatItems[i].content || '';
                    break;
                }
            }
        }

        for (let i = chatItems.length - 1; i >= 0; i--) {
            if (chatItems[i].sender === 'typing') chatItems.splice(i, 1);
        }

        chatItems.push({ sender: 'typing' });
        PhoneUI.renderAppContent('wechat');
        this._safeSaveData();

        try {
            let systemPrompt = localStorage.getItem('system_prompt') || '';
            let charPersona = localStorage.getItem('char_persona') || '';

            if (window.PhoneAPI?.LocalDB) {
                try {
                    const dbSys = await window.PhoneAPI.LocalDB.get('direct_sys_text');
                    const dbChar = await window.PhoneAPI.LocalDB.get('direct_char_text');
                    if (dbSys && typeof dbSys === 'string') systemPrompt = dbSys;
                    if (dbChar && typeof dbChar === 'string') charPersona = dbChar;
                } catch(e) {}
            }
            
            const currentNow = new Date();
            const curYear = currentNow.getFullYear();
            const curMonth = currentNow.getMonth() + 1;
            const curDate = currentNow.getDate();
            const curHour = currentNow.getHours(); 
            const curMin = currentNow.getMinutes();
            const daysArr = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
            const curWeek = daysArr[currentNow.getDay()];
            const timeStrStandard = `${String(curHour).padStart(2, '0')}:${String(curMin).padStart(2, '0')}`;

            let stablePrompt = `【⚠️当前现实唯一准确时间锚点】：此时此刻是 ${curYear}年${curMonth}月${curDate}日 ${curWeek} ${timeStrStandard}。\n\n`;
            if (systemPrompt) stablePrompt += `【系统核心指令】：\n${systemPrompt}\n\n`;
            if (charPersona) stablePrompt += `【角色设定】：\n${charPersona}\n\n`;

            const memoryContext = await this._buildOmbreMemoryContext(latestUserText);
            if (memoryContext) stablePrompt += memoryContext;

            stablePrompt += `【微信聊天与排版规则】：
1. 真实微信感：你正在微信上和她直接对话。请像真人发微信那样，口语自然，善用换行拆分短句，每次回复通常连发 2~4 条短消息（用换行隔开，系统会自动分割成微信聊天气泡）。
2. 严禁长篇大论：绝对禁止一次性输出几百字不换行的小作文或独白段落！
3. 如需写代码或公式推导，请完整保留格式。\n\n`;

            stablePrompt += `【读心术机制（心声法则）】：
在每次正式回复前，你必须使用 <inner> 和 </inner> 标签包裹一段你此刻【第一人称（“我”）的私密内心感受】（可以结合你心底浮现的回忆、对她的细微心思、好笑或心疼的念头）。之后直接换行输出你的正式微信回复内容。\n\n`;

            let messages = [{ role: 'system', content: stablePrompt }];

            let contextLimit = parseInt(localStorage.getItem('context_chat_limit') || '200', 10);
            if (contextLimit <= 0) contextLimit = 999999;
            const recentItems = chatItems.slice(-contextLimit);
            
            recentItems.forEach((item) => {
                if (item && item.sender !== 'typing') {
                    let text = item.content;
                    const imgMatch = text ? text.match(/^!\[.*?\]\((.*?)\)$/) : null;
                    if (item.sender === 'me' && imgMatch) {
                        messages.push({ role: 'user', content: [ { type: "image_url", image_url: { url: imgMatch[1] } } ] });
                    } else {
                        messages.push({ role: item.sender === 'me' ? 'user' : 'assistant', content: text || "" });
                    }
                }
            });

            const rawReply = await PhoneAPI.chatWithAI(messages);
            
            const innerMatch = rawReply.match(/<inner>([\s\S]*?)<\/inner>/i);
            const innerThought = innerMatch ? innerMatch[1].trim() : '';
            let finalReply = rawReply.replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/<inner>[\s\S]*?<\/inner>/gi, '').trim();
            if (!finalReply) finalReply = rawReply.trim();
            
            for (let i = chatItems.length - 1; i >= 0; i--) {
                if (chatItems[i].sender === 'typing') chatItems.splice(i, 1);
            }

            const replyParts = this._splitIntoChatBubbles(finalReply);

            for (let idx = 0; idx < replyParts.length; idx++) {
                chatItems.push({ 
                    sender: 'other', 
                    content: replyParts[idx], 
                    time: timeStr, 
                    date: dateStr, 
                    innerThought: idx === 0 ? (innerThought || '（TA正在看着你的消息...）') : '（连发消息）' 
                });
            }
            
            PhoneUI.renderAppContent('wechat');
            this._safeSaveData();

        } catch (error) {
            PhoneAPI?.showToast?.(error.message || '请求遇到异常');
            for (let i = chatItems.length - 1; i >= 0; i--) {
                if (chatItems[i].sender === 'typing') chatItems.splice(i, 1);
            }
            PhoneUI.renderAppContent('wechat');
            this._safeSaveData();
        }
    },

    async extractMemory(appId = 'wechat') {
        if (window.MemoryEngine?.manualManageMemory) {
            return await window.MemoryEngine.manualManageMemory();
        }
    },

    async manualManageMemory() {
        return this.extractMemory('wechat');
    },

    // 🌟【修复 4】：洗地进度按 roleId 拆分键名，防止多角色混淆
    async washMemory(appId = 'wechat') {
        const roleId = Config?.currentContactId || 'default';
        const summaryKey = `memory_last_summary_index_${roleId}`;
        const target = Config?.phoneData?.[roleId]?.[appId];
        if (!target || !Array.isArray(target.items)) {
            PhoneAPI?.showToast?.('当前暂无需要洗地的消息');
            return;
        }

        const keepCount = 120;
        const lastIdx = parseInt(localStorage.getItem(summaryKey) ?? localStorage.getItem('memory_last_summary_index') ?? '0', 10);
        
        if (target.items.length <= keepCount) {
            PhoneAPI?.showToast?.(`🌱 消息总共才 ${target.items.length} 条，无需洗地哦`);
            return;
        }

        const deletableCount = Math.max(0, target.items.length - keepCount);
        const confirmed = confirm(`🧹 记忆洗地安全提示：\n\n已归档到星海的早期消息共有 ${deletableCount} 条可以安全清理（将保留最近 ${keepCount} 条完整上下文）。\n\n是否确认清理？`);
        if (!confirmed) return;

        target.items.splice(0, deletableCount);
        localStorage.setItem(summaryKey, Math.max(0, lastIdx - deletableCount).toString());
        await this._safeSaveData();

        PhoneUI.renderAppContent?.('wechat');
        PhoneAPI?.showToast?.(`✨ 洗地完成！已释放 ${deletableCount} 条历史消息占用的内存`);
    }
};

if (typeof window !== 'undefined') { 
    window.ChatEngine = ChatEngine; 
    window.PhoneEngine = Object.assign(window.PhoneEngine || {}, ChatEngine);
}
