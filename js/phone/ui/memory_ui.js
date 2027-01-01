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

    openSkyConsole() {
        const modal = document.getElementById('sky-console-modal');
        if (modal) {
            modal.innerHTML = `
                <div style="font-weight:700;font-size:16px;color:#1e293b;margin-bottom:14px;text-align:center;">🌌 星海与星座中枢</div>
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
                    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                        <button type="button" onclick="window.MemoryUI.changeSkyShape('free');" style="padding:10px;background:#f1f5f9;color:#334155;border:1px solid #cbd5e1;border-radius:10px;font-size:12px;font-weight:600;cursor:pointer;">
                            💫 自由星空
                        </button>
                        <button type="button" onclick="window.MemoryUI.changeSkyShape('ring');" style="padding:10px;background:#f1f5f9;color:#334155;border:1px solid #cbd5e1;border-radius:10px;font-size:12px;font-weight:600;cursor:pointer;">
                            🪐 偏置星环
                        </button>
                    </div>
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
            modal.style.cssText = 'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%) scale(0.92);width:86%;max-width:340px;background:rgba(25,27,42,0.92);backdrop-filter:blur(24px);-webkit-backdrop-filter:blur(24px);border:1px solid rgba(125,249,255,0.3);border-radius:24px;box-shadow:0 20px 50px rgba(0,0,0,0.65),0 0 30px rgba(125,249,255,0.18);z-index:99999;opacity:0;pointer-events:none;transition:all 0.28s cubic-bezier(0.16,1,0.3,1);padding:22px;box-sizing:border-box;color:#fff;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;';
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
                    <div style="width:30px;height:30px;border-radius:10px;background:linear-gradient(135deg,rgba(125,249,255,0.35),rgba(99,102,241,0.2));display:flex;align-items:center;justify-content:center;color:#7df9ff;font-size:16px;">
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
            <div style="margin-top:18px;display:flex;justify-content:space-between;align-items:center;">
                <button onclick="window.MemoryEngine?.skyInstance?.focus('${node.id}')" style="padding:6px 12px;border-radius:10px;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.18);color:#93c5fd;font-size:11px;cursor:pointer;">
                    💫 对焦星座
                </button>
                <button onclick="window.PhoneUI.closeMemoryStarDetail()" style="padding:8px 20px;border-radius:12px;background:linear-gradient(135deg,#6366f1,#8b5cf6);border:none;color:#fff;font-size:12px;font-weight:600;cursor:pointer;box-shadow:0 4px 14px rgba(99,102,241,0.35);">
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

    changeSkyShape(shape) {
        localStorage.setItem('memory_sky_shape', shape);
        if (window.MemoryEngine) {
            if (window.MemoryEngine.skyInstance?.setShape) {
                window.MemoryEngine.skyInstance.setShape(shape);
            }
            this.resetSkyView();
        }
        this.closeSkyConsole();
        const names = { free: '自由星系', ring: '偏置星环' };
        window.PhoneAPI?.showToast?.(`🌌 已切换为：${names[shape] || shape}`);
    },

    resetSkyView() {
        if (window.MemoryEngine?.skyInstance) {
            window.MemoryEngine.skyInstance.destroy();
            window.MemoryEngine.skyInstance = null;
        }
        window.MemoryEngine?.initSky?.();
    },

    escapeHtml(str) {
        if (!str) return '';
        return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
    }
};

// 全局别名
if (typeof window !== 'undefined') {
    window.PhoneUI = window.PhoneUI || {};
    Object.assign(window.PhoneUI, MemoryUI);
    window.MemoryUI = MemoryUI;
}
