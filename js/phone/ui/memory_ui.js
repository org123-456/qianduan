export const MemoryUI = {
    vaultSearchQuery: '',

    enterStarrySea() {
        const cover = document.getElementById('memory-cover-view');
        const inside = document.getElementById('memory-inside-view');
        const bubbles = document.getElementById('floating-bubbles');
        if (cover && inside && bubbles) {
            cover.classList.add('dive-in');
            inside.classList.add('active');
            setTimeout(() => { bubbles.classList.add('show'); }, 300);
        }
        if (window.MemoryEngine && typeof window.MemoryEngine.initSky === 'function') {
            window.MemoryEngine.initSky();
        }
    },

    exitStarrySea() {
        const cover = document.getElementById('memory-cover-view');
        const inside = document.getElementById('memory-inside-view');
        const bubbles = document.getElementById('floating-bubbles');
        if (cover && inside && bubbles) {
            bubbles.classList.remove('show');
            inside.classList.remove('active');
            cover.classList.remove('dive-in');
        }
        if (window.MemoryEngine?.skyInstance?.highlightConstellation) {
            window.MemoryEngine.skyInstance.highlightConstellation(null);
        }
    },

    closeBlindBox() {
        const bg = document.getElementById('blindbox-bg');
        const modal = document.getElementById('blindbox-modal');
        if (bg) bg.classList.remove('show');
        if (modal) modal.classList.remove('show');
    },

    switchVaultTab(tab) {
        if (window.Config) window.Config.memoryVaultTab = tab;
        document.getElementById('tab-daily').classList.remove('active');
        document.getElementById('tab-permanent').classList.remove('active');
        document.getElementById('tab-' + tab).classList.add('active');
        this.updateVaultList(); 
    },

    handleVaultSearch(query) {
        this.vaultSearchQuery = query.toLowerCase();
        this.updateVaultList();
    },

    renderMemoryVault() {
        let container = document.getElementById('vault-list-container');
        if (!container) {
            const tabs = document.getElementById('tab-daily')?.parentElement;
            if (tabs && tabs.parentElement) {
                let dynamicBody = document.getElementById('vault-dynamic-body');
                if (!dynamicBody) {
                    dynamicBody = document.createElement('div');
                    dynamicBody.id = 'vault-dynamic-body';
                    dynamicBody.style.cssText = 'padding: 10px 14px; display: flex; flex-direction: column; gap: 12px;';
                    tabs.parentElement.appendChild(dynamicBody);
                }
                dynamicBody.innerHTML = `
                    <div style="display:flex;gap:6px;align-items:center;margin-bottom:10px;">
                        <div style="position:relative;flex:1;min-width:0;">
                            <input type="text" id="vault-search-input" placeholder="🔍 搜索记忆..." 
                                oninput="window.MemoryUI.handleVaultSearch(this.value)"
                                style="width:100%;box-sizing:border-box;padding:8px 10px 8px 30px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;font-size:12px;outline:none;" />
                            <i class="ph-bold ph-magnifying-glass" style="position:absolute;left:9px;top:50%;transform:translateY(-50%);color:#94a3b8;font-size:13px;"></i>
                        </div>
                        <button type="button" onclick="window.PhoneUI.importMemoryVault()" title="智能去重导入 JSON" style="flex-shrink:0;padding:8px 10px;background:#f1f5f9;color:#334155;border:1px solid #cbd5e1;border-radius:12px;font-size:11px;font-weight:600;display:flex;align-items:center;gap:3px;cursor:pointer;white-space:nowrap;">
                            <i class="ph-bold ph-arrow-down" style="color:#0284c7;"></i> 导入 JSON
                        </button>
                        <button type="button" onclick="window.PhoneUI.exportLivingMemoryJson()" title="导出 TG (LivingMemory) 专属 JSON" style="flex-shrink:0;padding:8px 10px;background:linear-gradient(135deg, #8b5cf6, #6366f1);color:#fff;border:none;border-radius:12px;font-size:11px;font-weight:600;display:flex;align-items:center;gap:3px;cursor:pointer;white-space:nowrap;box-shadow:0 2px 6px rgba(99,102,241,0.25);">
                            <i class="ph-bold ph-arrow-up"></i> 导出 TG JSON
                        </button>
                    </div>
                    <div id="vault-list-container" style="display:flex;flex-direction:column;gap:12px;"></div>
                `;
            }
        }
        this.updateVaultList();
    },

    // 🌟【完整恢复你的原版控制台布局】绝对不动任何按钮和样式！
    openSkyConsole() {
        const modal = document.getElementById('sky-console-modal');
        if (modal) {
            modal.innerHTML = `
                <div style="font-weight:700;font-size:16px;color:#1e293b;margin-bottom:14px;text-align:center;">🌌 星海心境管理</div>
                <div style="display:flex;flex-direction:column;gap:10px;">
                    <button type="button" onclick="window.MemoryEngine?.openEmbeddingSettings?.();window.PhoneUI.closeSkyConsole();" style="padding:12px;background:linear-gradient(135deg,#312e81,#4338ca);color:#fff;border:none;border-radius:12px;font-size:14px;font-weight:600;display:flex;align-items:center;justify-content:center;gap:6px;cursor:pointer;box-shadow:0 2px 8px rgba(67,56,202,0.3);">
                        🔮 语义向量引擎 (Embedding)
                    </button>
                    <button type="button" onclick="window.MemoryEngine?.triggerDream?.();window.PhoneUI.closeSkyConsole();" style="padding:12px;background:linear-gradient(135deg,#4c1d95,#6d28d9);color:#fff;border:none;border-radius:12px;font-size:14px;font-weight:600;display:flex;align-items:center;justify-content:center;gap:6px;cursor:pointer;box-shadow:0 2px 8px rgba(109,40,217,0.3);">
                        🌙 触发深夜做梦自省 (Dream)
                    </button>
                    <button type="button" onclick="window.MemoryUI.showImportanceAudit();window.PhoneUI.closeSkyConsole();" style="padding:12px;background:#f8fafc;color:#475569;border:1px solid #cbd5e1;border-radius:12px;font-size:14px;font-weight:600;display:flex;align-items:center;justify-content:center;gap:6px;cursor:pointer;">
                        ⭐ 查看核心记忆审计 (Ombre)
                    </button>
                    <button type="button" onclick="window.PhoneUI.exportMemoryVault();window.PhoneUI.closeSkyConsole();" style="padding:12px;background:#6366f1;color:#fff;border:none;border-radius:12px;font-size:14px;font-weight:600;display:flex;align-items:center;justify-content:center;gap:6px;cursor:pointer;">
                        📖 导出记忆手札 (.txt 文本)
                    </button>
                    <button type="button" onclick="window.PhoneUI.openApp('memory_vault','记忆库');window.PhoneUI.closeSkyConsole();" style="padding:12px;background:#f1f5f9;color:#334155;border:none;border-radius:12px;font-size:14px;font-weight:500;display:flex;align-items:center;justify-content:center;gap:6px;cursor:pointer;">
                        📜 查看心底记忆列表
                    </button>
                    <button type="button" onclick="window.PhoneUI.closeSkyConsole();" style="padding:10px;background:transparent;color:#94a3b8;border:none;font-size:13px;cursor:pointer;margin-top:4px;">
                        关闭
                    </button>
                </div>
            `;
        }
        const bg = document.getElementById('sky-console-bg');
        if (bg) { bg.style.zIndex = '9999'; bg.classList.add('show'); }
        if (modal) { modal.style.zIndex = '10000'; modal.classList.add('show'); }
    },

    showImportanceAudit() {
        if (!window.MemoryEngine?.surfaceByImportance) return;
        const list = window.MemoryEngine.surfaceByImportance(5, 15);
        if (!list.length) {
            window.PhoneAPI?.showToast?.("暂无核心重要记忆");
            return;
        }

        const linesHtml = list.map(b => `
            <div style="padding:10px 12px;background:rgba(255,255,255,0.05);border-left:3px solid #818cf8;border-radius:6px;margin-bottom:8px;">
                <div style="display:flex;justify-content:space-between;font-size:12px;color:#c4b5fd;margin-bottom:4px;">
                    <b>${this.escapeHtml(b.title)}</b>
                    <span>★ 重要度 ${b.importance || 5}/10</span>
                </div>
                <div style="font-size:12px;color:#e2e8f0;line-height:1.5;">${this.escapeHtml(b.content)}</div>
                ${b.why_remembered ? `<div style="font-size:11px;color:#a5b4fc;margin-top:4px;">💭 ${this.escapeHtml(b.why_remembered)}</div>` : ''}
            </div>
        `).join('');

        const modal = document.createElement('div');
        modal.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.65);z-index:99999;display:flex;align-items:center;justify-content:center;backdrop-filter:blur(6px);padding:20px;box-sizing:border-box;';
        modal.innerHTML = `
            <div style="background:#1b1e2e;border:1px solid #3d466b;border-radius:16px;width:100%;max-width:380px;max-height:80vh;overflow-y:auto;padding:20px;color:#fff;box-sizing:border-box;">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
                    <h3 style="margin:0;font-size:16px;color:#9fb4e8;">⭐ 核心记忆阶梯审计</h3>
                    <button id="close-audit-btn" style="background:none;border:none;color:#94a3b8;font-size:18px;cursor:pointer;">✕</button>
                </div>
                <div style="font-size:11px;color:#94a3b8;margin-bottom:12px;line-height:1.4;">
                    按 Ombre 阶梯保底算法拉取的最核心人生印记（抗衰减）：
                </div>
                <div>${linesHtml}</div>
            </div>
        `;
        document.body.appendChild(modal);
        modal.querySelector('#close-audit-btn').onclick = () => modal.remove();
    },

    closeSkyConsole() {
        const bg = document.getElementById('sky-console-bg');
        const modal = document.getElementById('sky-console-modal');
        if (bg) bg.classList.remove('show');
        if (modal) modal.classList.remove('show');
    },

    showMemoryStarDetail(node) {
        if (!node) return;
        let modalBg = document.getElementById('star-detail-bg');
        let modal = document.getElementById('star-detail-modal');

        if (!modalBg) {
            modalBg = document.createElement('div');
            modalBg.id = 'star-detail-bg';
            modalBg.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.55);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);z-index:99998;opacity:0;pointer-events:none;transition:opacity 0.25s ease;';
            document.body.appendChild(modalBg);
            modalBg.onclick = () => window.PhoneUI.closeMemoryStarDetail();
        }

        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'star-detail-modal';
            modal.style.cssText = 'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%) scale(0.92);width:86%;max-width:340px;background:rgba(25,27,42,0.88);backdrop-filter:blur(24px);-webkit-backdrop-filter:blur(24px);border:1px solid rgba(255,255,255,0.18);border-radius:24px;box-shadow:0 20px 50px rgba(0,0,0,0.65),0 0 30px rgba(167,139,250,0.18);z-index:99999;opacity:0;pointer-events:none;transition:all 0.28s cubic-bezier(0.16,1,0.3,1);padding:22px;box-sizing:border-box;color:#fff;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;';
            document.body.appendChild(modal);
        }

        const title = this.escapeHtml(node.title || '心底的记忆');
        const date = this.escapeHtml(node.date || '星历');
        const rawContent = (node.content || '暂无内容').replace(/---/g, '\n').trim();
        const contentHtml = this.escapeHtml(rawContent).replace(/\n/g, '<br style="margin-bottom:8px;">');

        const whyRemembered = node.why_remembered ? `
            <div style="margin-top:12px;padding:8px 10px;background:rgba(139,92,246,0.15);border-left:3px solid #a78bfa;border-radius:4px;font-size:11px;color:#c4b5fd;line-height:1.5;">
                <div style="font-weight:600;margin-bottom:2px;">💭 留存心境：</div>
                ${this.escapeHtml(node.why_remembered)}
            </div>` : '';

        const actBadge = (node.activation_count !== undefined) ? 
            `<span style="background:rgba(255,255,255,0.1);padding:2px 6px;border-radius:6px;font-size:10px;color:#cbd5e1;margin-left:6px;">想起 ${node.activation_count} 次</span>` : '';

        modal.innerHTML = `
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;border-bottom:1px solid rgba(255,255,255,0.1);padding-bottom:12px;">
                <div style="display:flex;align-items:center;gap:8px;">
                    <div style="width:30px;height:30px;border-radius:10px;background:linear-gradient(135deg,rgba(167,139,250,0.35),rgba(196,181,253,0.1));display:flex;align-items:center;justify-content:center;color:#c4b5fd;font-size:16px;">
                        <i class="ph-fill ph-sparkle"></i>
                    </div>
                    <div>
                        <div style="font-size:14px;font-weight:700;color:#f3f4f6;letter-spacing:0.3px;display:flex;align-items:center;">
                            ${title} ${actBadge}
                        </div>
                        <div style="font-size:11px;color:rgba(255,255,255,0.45);margin-top:2px;">${date}</div>
                    </div>
                </div>
                <button onclick="window.PhoneUI.closeMemoryStarDetail()" style="background:rgba(255,255,255,0.08);border:none;color:rgba(255,255,255,0.6);width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:14px;transition:0.2s;">
                    ✕
                </button>
            </div>
            <div style="max-height:45vh;overflow-y:auto;font-size:13px;line-height:1.75;color:rgba(255,255,255,0.85);letter-spacing:0.4px;padding-right:4px;word-break:break-word;">
                ${contentHtml}
            </div>
            ${whyRemembered}
            <div style="margin-top:18px;display:flex;justify-content:flex-end;">
                <button onclick="window.PhoneUI.closeMemoryStarDetail()" style="padding:8px 20px;border-radius:12px;background:linear-gradient(135deg,#8b5cf6,#a78bfa);border:none;color:#fff;font-size:12px;font-weight:600;cursor:pointer;box-shadow:0 4px 14px rgba(139,92,246,0.35);">
                    收起
                </button>
            </div>
        `;

        requestAnimationFrame(() => {
            modalBg.style.opacity = '1';
            modalBg.style.pointerEvents = 'auto';
            modal.style.opacity = '1';
            modal.style.pointerEvents = 'auto';
            modal.style.transform = 'translate(-50%,-50%) scale(1)';
        });
    },

    closeMemoryStarDetail() {
        const modalBg = document.getElementById('star-detail-bg');
        const modal = document.getElementById('star-detail-modal');
        if (modalBg) {
            modalBg.style.opacity = '0';
            modalBg.style.pointerEvents = 'none';
        }
        if (modal) {
            modal.style.opacity = '0';
            modal.style.pointerEvents = 'none';
            modal.style.transform = 'translate(-50%,-50%) scale(0.92)';
        }
        if (window.MemoryEngine?.skyInstance?.highlightConstellation) {
            window.MemoryEngine.skyInstance.highlightConstellation(null);
        }
    },

    handleStarSearch(query) {
        const box = document.getElementById('sky-search-results');
        if (!box) return;
        const data = window.PhoneAPI?.EchoVault?.getData?.() || {daily:{}, permanent:{}, archive:{}};
        const q = String(query || '').trim().toLowerCase();
        const found = [];
        ['daily', 'permanent', 'archive'].forEach(section => {
            Object.entries(data[section] || {}).forEach(([key, item]) => {
                const text = typeof item === 'string' ? item : String(item?.content || '');
                if (!q || key.toLowerCase().includes(q) || text.toLowerCase().includes(q)) {
                    found.push({section, key, text});
                }
            });
        });
        box.innerHTML = found.slice(0, 25).map(item =>
            '<button class="action-btn" style="text-align:left;white-space:normal" onclick="window.PhoneUI.openApp(\'memory_vault\', \'记忆库列表\');window.PhoneUI.closeSkyConsole();">' +
            this.escapeHtml(item.key) + '<div style="font-size:12px;margin-top:4px">' + this.escapeHtml(item.text.slice(0,100)) + '</div></button>'
        ).join('') || '<div class="ev-empty">没有找到匹配的记忆</div>';
    },

    focusGalaxy(mode) {
        if (mode === 'vault') {
            this.openApp('memory_vault', '记忆库列表');
            this.closeSkyConsole();
            return;
        }
        if (mode === 'fav') {
            window.alert('收藏星系暂未建立独立数据标记。');
        }
    },

    changeSkyShape(shape) {
        localStorage.setItem('memory_sky_shape', shape);
        if (window.MemoryEngine) {
            window.MemoryEngine.skyShape = shape;
            if (window.MemoryEngine.skyInstance?.setShape) {
                window.MemoryEngine.skyInstance.setShape(shape);
            } else {
                this.resetSkyView();
            }
        }
        this.closeSkyConsole();
        const names = { free: '自由星系', spiral: '恒星轨道', ring: '星环模式' };
        window.PhoneAPI?.showToast?.(`🌌 已切换为：${names[shape] || shape}`);
    },

    resetSkyView() {
        if (window.MemoryEngine?.skyInstance) {
            window.MemoryEngine.skyInstance.destroy();
            window.MemoryEngine.skyInstance = null;
        }
        window.MemoryEngine?.initSky?.();
    },

    openMemoryLog() {
        const bg = document.getElementById('memory-log-bg');
        const modal = document.getElementById('memory-log-modal');
        const list = document.getElementById('memory-log-list');
        let logs = [];
        try { logs = JSON.parse(localStorage.getItem('memory_logs') || '[]'); } catch (e) {}
        if (list) list.innerHTML = logs.length ? logs.slice().reverse().map(log =>
            '<div class="ev-card"><div class="ev-card-header"><span>' + this.escapeHtml(log.time || '') +
            '</span><span>' + this.escapeHtml(log.action || '') + '</span></div><div class="ev-body">' +
            this.escapeHtml(log.content || '') + '</div></div>'
        ).join('') : '<div class="ev-empty">暂时没有星海变动日志</div>';
        bg?.classList.add('show');
        modal?.classList.add('show');
    },

    closeMemoryLog() {
        document.getElementById('memory-log-bg')?.classList.remove('show');
        document.getElementById('memory-log-modal')?.classList.remove('show');
    },

    exportLivingMemoryJson() {
        try {
            const data = window.PhoneAPI?.EchoVault?.getData?.();
            if (!data || typeof data !== 'object') throw new Error('当前记忆库不可用');

            const memories = [];
            const myName = localStorage.getItem('my_name') || '卿卿';
            const taName = localStorage.getItem('char_name') || '不死途';
            const participants = [myName, taName].filter(Boolean);

            Object.entries(data.permanent || {}).forEach(([key, item]) => {
                const text = (typeof item === 'string' ? item : item?.content || '').replace(/---/g, '\n').trim();
                if (!text) return;
                const rawTags = (item?.tags || key || '永久记忆').split(/[,，\s]+/).filter(Boolean);
                memories.push({
                    content: text,
                    importance: 0.9,
                    topics: rawTags.length ? rawTags : ['核心记忆'],
                    key_facts: [key],
                    participants: participants,
                    memory_type: 'core',
                    original_id: 'ev_p_' + key,
                    metadata: {
                        source: 'echovault',
                        anchor_key: key,
                        why_remembered: item?.why_remembered || ''
                    }
                });
            });

            Object.entries(data.daily || {}).forEach(([dateKey, item]) => {
                const text = (item?.content || '').replace(/---/g, '\n').trim();
                if (!text) return;
                const rawTags = (item?.tags || '日常随笔').split(/[,，\s]+/).filter(Boolean);
                const valence = Number(item?.valence) || 0.6;
                const importance = Math.min(0.85, Math.max(0.4, Number((valence * 0.5 + 0.35).toFixed(2))));
                memories.push({
                    content: text,
                    importance: importance,
                    topics: rawTags.length ? rawTags : ['日常'],
                    key_facts: rawTags,
                    participants: participants,
                    memory_type: 'episodic',
                    original_id: 'ev_d_' + dateKey,
                    metadata: {
                        source: 'echovault',
                        record_date: dateKey,
                        why_remembered: item?.why_remembered || ''
                    }
                });
            });

            if (memories.length === 0) {
                alert('当前记忆库没有任何记录可导出。');
                return;
            }

            const payload = {
                format: "livingmemory",
                schema_version: 1,
                memories: memories
            };

            const jsonStr = JSON.stringify(payload, null, 2);
            const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            const now = new Date();
            const stamp = `${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}`;
            a.href = url;
            a.download = `livingmemory_vault_${stamp}.json`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            window.PhoneAPI?.showToast?.(`✨ 成功导出 ${memories.length} 条 LivingMemory 格式记忆！`);
        } catch (err) {
            alert('导出失败：' + (err?.message || '未知错误'));
        }
    },

    exportMemoryVault() {
        try {
            const data = window.PhoneAPI?.EchoVault?.getData?.();
            if (!data || typeof data !== 'object') throw new Error('当前记忆库不可用');
            
            const myName = localStorage.getItem('my_name') || '卿卿';
            const taName = localStorage.getItem('char_name') || '不死途';
            const now = new Date();
            const dateStr = `${now.getFullYear()}年${now.getMonth()+1}月${now.getDate()}日`;

            let txt = `========================================\n`;
            txt += `      📖 《${taName}与${myName}的心底记忆手札》\n`;
            txt += `      导出时间：${dateStr}\n`;
            txt += `========================================\n\n`;

            txt += `【🌟 永恒锚点记忆】\n`;
            txt += `----------------------------------------\n`;
            const permKeys = Object.keys(data.permanent || {});
            if (permKeys.length === 0) {
                txt += `（暂无永久锚点）\n\n`;
            } else {
                permKeys.forEach((key, idx) => {
                    const item = data.permanent[key];
                    const content = (item?.content || String(item)).replace(/---/g, '\n').trim();
                    const tags = item?.tags ? ` [标签: ${item.tags}]` : '';
                    const why = item?.why_remembered ? `\n[留存心境: ${item.why_remembered}]` : '';
                    txt += `${idx + 1}. [${key}]${tags}\n${content}${why}\n\n`;
                });
            }

            txt += `\n【📅 日常心境与陪伴碎片】\n`;
            txt += `----------------------------------------\n`;
            const dailyKeys = Object.keys(data.daily || {}).sort((a, b) => b.localeCompare(a));
            if (dailyKeys.length === 0) {
                txt += `（暂无日常记忆）\n\n`;
            } else {
                dailyKeys.forEach((date, idx) => {
                    const item = data.daily[date];
                    const content = (item?.content || '').replace(/---/g, '\n').trim();
                    const tags = item?.tags ? ` | 🏷️ ${item.tags}` : '';
                    const why = item?.why_remembered ? `\n[心境理由: ${item.why_remembered}]` : '';
                    txt += `【${date}${tags}】\n${content}${why}\n\n`;
                });
            }

            txt += `========================================\n`;
            txt += `               手札记录完毕               \n`;
            txt += `========================================\n`;

            const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            const stamp = `${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}`;
            a.href = url;
            a.download = `${taName}与${myName}的记忆手札-${stamp}.txt`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            window.PhoneAPI?.showToast?.('✨ 记忆手札已导出为文本文件！');
        } catch (err) {
            alert('导出失败：' + (err?.message || '未知错误'));
        }
    },

    getMemoryFingerprint(text) {
        if (!text) return '';
        return String(text)
            .replace(/[^\u4e00-\u9fa5a-zA-Z0-9]/g, '')
            .toLowerCase();
    },

    async importMemoryVault(event) {
        if (!event?.target?.files || !event.target.files.length) {
            let fileInput = document.getElementById('temp-memory-file-input');
            if (!fileInput) {
                fileInput = document.createElement('input');
                fileInput.type = 'file';
                fileInput.id = 'temp-memory-file-input';
                fileInput.accept = '.json,application/json';
                fileInput.style.display = 'none';
                document.body.appendChild(fileInput);
            }
            fileInput.onchange = (e) => this.importMemoryVault(e);
            fileInput.click();
            return;
        }

        const input = event.target;
        const file = input.files[0];
        if (!file) return;

        try {
            if (file.size > 20 * 1024 * 1024) throw new Error('文件超过 20MB，已停止导入');
            const text = await file.text();
            
            if (window.MemoryEngine?.importJsonMemories) {
                const count = window.MemoryEngine.importJsonMemories(text);
                if (count > 0) {
                    this.updateVaultList();
                    return;
                }
            }

            const payload = JSON.parse(text);
            const api = window.PhoneAPI;
            if (!api?.EchoVault?.getData || !api?.EchoVault?.saveData) throw new Error('记忆库存储接口不可用');
            
            const current = api.EchoVault.getData() || { daily: {}, permanent: {}, archive: {} };
            const merged = {
                daily: { ...(current.daily || {}) },
                permanent: { ...(current.permanent || {}) },
                archive: { ...(current.archive || {}) }
            };

            const existingDailyFps = new Set();
            const existingPermFps = new Set();
            Object.values(merged.daily || {}).forEach(item => {
                const fp = this.getMemoryFingerprint(item?.content || item);
                if (fp) existingDailyFps.add(fp);
            });
            Object.values(merged.permanent || {}).forEach(item => {
                const fp = this.getMemoryFingerprint(item?.content || item);
                if (fp) existingPermFps.add(fp);
            });

            let added = 0;
            let skipped = 0;

            if (Array.isArray(payload.memories)) {
                payload.memories.forEach((m, idx) => {
                    const content = (m.content || '').trim();
                    if (!content) { skipped++; return; }

                    const fp = this.getMemoryFingerprint(content);
                    const isCore = m.memory_type === 'core';
                    const targetSection = isCore ? 'permanent' : 'daily';
                    const targetFpSet = isCore ? existingPermFps : existingDailyFps;

                    if (targetFpSet.has(fp)) { skipped++; return; }

                    if (isCore) {
                        const anchorKey = m.metadata?.anchor_key || m.key_facts?.[0] || `核心记忆_${Date.now()}_${idx}`;
                        if (merged.permanent[anchorKey]) { skipped++; return; }
                        const tags = Array.isArray(m.topics) ? m.topics.join(', ') : (m.topics || '核心');
                        merged.permanent[anchorKey] = {
                            content: content,
                            tags: tags,
                            why_remembered: m.metadata?.why_remembered || '',
                            created: m.timestamp || new Date().toISOString()
                        };
                        targetFpSet.add(fp);
                        added++;
                    } else {
                        const now = new Date();
                        const timeOffset = idx * 1000;
                        const dateObj = new Date(now.getTime() - timeOffset);
                        const defaultDateStr = `${dateObj.getFullYear()}-${String(dateObj.getMonth()+1).padStart(2,'0')}-${String(dateObj.getDate()).padStart(2,'0')} ${String(dateObj.getHours()).padStart(2,'0')}:${String(dateObj.getMinutes()).padStart(2,'0')}:${String(dateObj.getSeconds()).padStart(2,'0')}`;
                        
                        let dateKey = m.metadata?.record_date || defaultDateStr;
                        if (merged.daily[dateKey]) dateKey = `${dateKey}_${idx}`;
                        const tags = Array.isArray(m.topics) ? m.topics.join(', ') : (m.topics || '日常');
                        merged.daily[dateKey] = {
                            content: content,
                            tags: tags,
                            valence: (typeof m.importance === 'number') ? m.importance : 0.6,
                            why_remembered: m.metadata?.why_remembered || ''
                        };
                        targetFpSet.add(fp);
                        added++;
                    }
                });
            }

            if (added > 0) {
                api.EchoVault.saveData(merged);
                alert(`🎉 智能导入完成！\n\n✨ 成功新增：${added} 条新记忆\n🛡️ 智能去重：跳过 ${skipped} 条重复记忆`);
                this.updateVaultList();
                if (window.MemoryEngine?.initSky) window.MemoryEngine.initSky();
            } else {
                alert(`💡 未发现新记忆：备份中的记忆均已存在，智能去重跳过了 ${skipped} 条重复记录。`);
            }
        } catch (err) {
            alert('❌ 导入失败：' + (err?.message || '请确认文件格式有效'));
        } finally {
            if (input) input.value = '';
        }
    },

    updateVaultList() {
        let listContainer = document.getElementById('vault-list-container');
        if (!listContainer) {
            this.renderMemoryVault();
            listContainer = document.getElementById('vault-list-container');
            if (!listContainer) return;
        }

        const rawData = window.PhoneAPI?.EchoVault?.getData?.() || {};
        const data = {
            daily: rawData.daily || {},
            permanent: rawData.permanent || {},
            archive: rawData.archive || {}
        };

        const tab = window.Config?.memoryVaultTab || 'daily';
        const query = this.vaultSearchQuery || '';
        
        let html = '';
        if (tab === 'daily') {
            let dates = Object.keys(data.daily).sort((a, b) => b.localeCompare(a));
            if (query) {
                dates = dates.filter(d => {
                    const item = data.daily[d];
                    const content = typeof item === 'string' ? item : (item?.content || '');
                    const tags = item?.tags || '';
                    return d.includes(query) || tags.toLowerCase().includes(query) || content.toLowerCase().includes(query);
                });
            }
            if (dates.length === 0) {
                html = '<div class="ev-empty" style="text-align:center;padding:40px 20px;color:#94a3b8;font-size:13px;"><i class="ph-fill ph-tray" style="font-size:36px;opacity:0.4;display:block;margin-bottom:8px;"></i>暂无日常记忆记录</div>';
            } else {
                dates.forEach(date => {
                    const item = data.daily[date];
                    let content = (typeof item === 'string' ? item : item?.content || '').replace(/---/g, '\n').trim();
                    const tags = item?.tags || '日常';
                    const why = item?.why_remembered ? `<div style="margin-top:6px;font-size:11px;color:#818cf8;background:#f5f3ff;padding:4px 8px;border-radius:6px;">💭 心境: ${this.escapeHtml(item.why_remembered)}</div>` : '';
                    
                    const resolvedBadge = item?.resolved ? `<span style="background:#f1f5f9;color:#94a3b8;padding:1px 5px;border-radius:4px;font-size:10px;margin-left:4px;">🍃 已安然沉淀</span>` : '';
                    const decayScore = item?.decay_score ? `<span style="font-size:10px;color:#cbd5e1;margin-left:6px;">(活跃度: ${item.decay_score})</span>` : '';

                    html += `
                    <div class="ev-card" style="background:#fff;border:1px solid #f1f5f9;border-radius:16px;padding:14px;box-shadow:0 2px 8px rgba(0,0,0,0.02);margin-bottom:10px;">
                        <div class="ev-card-header" style="display:flex;justify-content:space-between;font-size:12px;color:#94a3b8;margin-bottom:8px;">
                            <span><i class="ph-bold ph-calendar-blank"></i> ${date} ${decayScore}</span>
                            <span style="background:#f1f5f9;color:#64748b;padding:2px 8px;border-radius:10px;font-size:11px;"># ${this.escapeHtml(tags)} ${resolvedBadge}</span>
                        </div>
                        <div class="ev-body" style="font-size:13px;line-height:1.6;color:#334155;white-space:pre-wrap;word-break:break-word;">${this.escapeHtml(content)}</div>
                        ${why}
                        <div class="ev-card-footer" style="display:flex;justify-content:flex-end;gap:14px;margin-top:10px;padding-top:8px;border-top:1px dashed #f1f5f9;color:#94a3b8;font-size:15px;cursor:pointer;">
                            <i class="ph-bold ph-share-network" onclick="window.PhoneUI.shareMemoryItem('${date}', 'daily')" title="发送到聊天"></i>
                            <i class="ph-bold ph-pencil-simple" onclick="window.PhoneUI.openEvEdit('${date}', 'daily')" title="编辑"></i>
                            <i class="ph-bold ph-trash" onclick="window.PhoneUI.deleteMemoryItem('${date}', 'daily')" title="删除" style="color:#f87171;"></i>
                        </div>
                    </div>`;
                });
            }
        } else {
            let keys = Object.keys(data.permanent).sort((a, b) => {
                const timeA = data.permanent[a]?.created || '';
                const timeB = data.permanent[b]?.created || '';
                return timeB.localeCompare(timeA);
            });
            if (query) {
                keys = keys.filter(k => {
                    const item = data.permanent[k];
                    const content = typeof item === 'string' ? item : (item?.content || '');
                    const tags = item?.tags || '';
                    return k.toLowerCase().includes(query) || tags.toLowerCase().includes(query) || content.toLowerCase().includes(query);
                });
            }
            if (keys.length === 0) {
                html = '<div class="ev-empty" style="text-align:center;padding:40px 20px;color:#94a3b8;font-size:13px;"><i class="ph-fill ph-anchor" style="font-size:36px;opacity:0.4;display:block;margin-bottom:8px;"></i>暂无永恒锚点记忆</div>';
            } else {
                keys.forEach(key => {
                    const item = data.permanent[key];
                    let content = (typeof item === 'string' ? item : item?.content || '').replace(/---/g, '\n').trim();
                    const tags = item?.tags || '永恒';
                    const why = item?.why_remembered ? `<div style="margin-top:6px;font-size:11px;color:#818cf8;background:#f5f3ff;padding:4px 8px;border-radius:6px;">💭 心境: ${this.escapeHtml(item.why_remembered)}</div>` : '';
                    html += `
                    <div class="ev-card ev-permanent-card" style="background:linear-gradient(135deg,rgba(245,243,255,0.7),#fff);border:1px solid #ede9fe;border-radius:16px;padding:14px;box-shadow:0 2px 8px rgba(124,58,237,0.03);margin-bottom:10px;">
                        <div class="ev-card-header" style="display:flex;justify-content:space-between;font-size:12px;color:#8b5cf6;margin-bottom:8px;">
                            <span style="font-weight:600;"><i class="ph-fill ph-anchor"></i> ${this.escapeHtml(key)}</span>
                            <span style="background:#ede9fe;color:#7c3aed;padding:2px 8px;border-radius:10px;font-size:11px;">★ ${this.escapeHtml(tags)}</span>
                        </div>
                        <div class="ev-body" style="font-size:13px;line-height:1.6;color:#334155;white-space:pre-wrap;word-break:break-word;">${this.escapeHtml(content)}</div>
                        ${why}
                        <div class="ev-card-footer" style="display:flex;justify-content:flex-end;gap:14px;margin-top:10px;padding-top:8px;border-top:1px dashed #ede9fe;color:#a78bfa;font-size:15px;cursor:pointer;">
                            <i class="ph-bold ph-share-network" onclick="window.PhoneUI.shareMemoryItem('${key}', 'permanent')" title="发送到聊天"></i>
                            <i class="ph-bold ph-pencil-simple" onclick="window.PhoneUI.openEvEdit('${key}', 'permanent')" title="编辑"></i>
                            <i class="ph-bold ph-trash" onclick="window.PhoneUI.deleteMemoryItem('${key}', 'permanent')" title="删除" style="color:#f87171;"></i>
                        </div>
                    </div>`;
                });
            }
        }
        listContainer.innerHTML = html;
    },

    shareMemoryItem(key, type) {
        if (!window.PhoneAPI || !window.PhoneAPI.EchoVault) return;
        const data = window.PhoneAPI.EchoVault.getData();
        const item = data[type][key];
        if (!item) return;
        
        let content = item.content.replace(/---/g, ' ').trim();
        if (content.length > 40) content = content.substring(0, 40) + '...';

        const text = `> ✨ **记忆回溯**\n> 📅 ${type === 'daily' ? key.split(' ')[0] : '永久锚点'} | 🏷️ ${item.tags || '无'}\n> \n> _"${content}"_`;
        
        const input = document.getElementById('chat-input');
        if(input && window.PhoneEngine && window.PhoneEngine.sendChatMessage) {
            input.value = text;
            window.PhoneEngine.sendChatMessage();
            window.PhoneUI.closeApp();
            if(typeof switchTab === 'function') switchTab(2); 
        }
    },

    openEvEdit(key, type) {
        if (!window.PhoneAPI || !window.PhoneAPI.EchoVault) return;
        const data = window.PhoneAPI.EchoVault.getData();
        const item = data[type][key];
        if (!item) return;
        
        document.getElementById('ev-edit-date').innerText = key;
        document.getElementById('ev-edit-date').dataset.key = key;
        document.getElementById('ev-edit-date').dataset.type = type;
        document.getElementById('ev-edit-content').value = item.content;
        
        document.getElementById('ev-edit-bg').classList.add('show');
        document.getElementById('ev-edit-modal').classList.add('show');
    },

    closeEvEdit() {
        document.getElementById('ev-edit-bg').classList.remove('show');
        document.getElementById('ev-edit-modal').classList.remove('show');
    },

    saveEvEdit() {
        const key = document.getElementById('ev-edit-date').dataset.key;
        const type = document.getElementById('ev-edit-date').dataset.type;
        const content = document.getElementById('ev-edit-content').value.trim();
        if (!content) { window.PhoneAPI.showToast("内容不能为空哦"); return; }
        
        if (window.PhoneAPI && window.PhoneAPI.EchoVault) {
            const data = window.PhoneAPI.EchoVault.getData();
            if (data[type] && data[type][key]) {
                const item = data[type][key];
                item.content = content;
                item.last_active = new Date().toISOString().replace('T', ' ').slice(0, 19);
                
                if (window.MemoryEngine?.touch) {
                    window.MemoryEngine.touch(key, false);
                }

                window.PhoneAPI.EchoVault.saveData(data);
                window.PhoneAPI.showToast("✅ 修改已保存并重新激活");
                this.closeEvEdit();
                this.updateVaultList(); 
                if(window.MemoryEngine?.initSky) window.MemoryEngine.initSky();
            }
        }
    },

    deleteMemoryItem(key, type) {
        if (!confirm("确定要删除这条记忆吗？")) return;
        if (window.PhoneAPI && window.PhoneAPI.EchoVault) {
            window.PhoneAPI.EchoVault.deleteItem(type, key);
            window.PhoneAPI.showToast("🗑️ 记忆已删除");
            this.updateVaultList(); 
            if(window.MemoryEngine?.initSky) window.MemoryEngine.initSky();
        }
    },

    escapeHtml(str) {
        if (!str) return '';
        return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
    }
};

// 🌟 全局映射统一补齐
if (typeof window !== 'undefined') {
    window.PhoneUI = window.PhoneUI || {};
    Object.assign(window.PhoneUI, MemoryUI);
    window.MemoryUI = MemoryUI;
    window.exportLivingMemoryJson = () => MemoryUI.exportLivingMemoryJson();
    window.exportMemoryVault = () => MemoryUI.exportMemoryVault();
    window.importMemoryVault = (e) => MemoryUI.importMemoryVault(e);
    window.closeSkyConsole = () => MemoryUI.closeSkyConsole();
    window.openSkyConsole = () => MemoryUI.openSkyConsole();
    window.showImportanceAudit = () => MemoryUI.showImportanceAudit();
    window.focusGalaxy = (mode) => MemoryUI.focusGalaxy(mode);
    window.changeSkyShape = (s) => MemoryUI.changeSkyShape(s);
    window.resetSkyView = () => MemoryUI.resetSkyView();
}
