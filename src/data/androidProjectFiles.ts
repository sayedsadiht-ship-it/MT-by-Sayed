export interface AndroidProjectFile {
  path: string;
  folder: string;
  name: string;
  language: 'kotlin' | 'xml' | 'html' | 'gradle' | 'properties' | 'yaml' | 'markdown' | 'proguard' | 'bash' | 'text';
  description: string;
  content: string;
}

export const OFFLINE_TRACKER_HTML = "<!doctype html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover\">\n<meta name=\"theme-color\" content=\"#173f35\">\n<meta name=\"description\" content=\"Personal money tracker with income, expense history, cloud sync, and PIN lock.\">\n<title>My Money Tracker</title>\n<style>\n:root{font-family:system-ui,-apple-system,\"Segoe UI\",Roboto,sans-serif;color:#13251f;background:#f3f8f6;-webkit-tap-highlight-color:transparent}\n*{box-sizing:border-box}\nbody{margin:0;padding:16px 14px 96px;max-width:560px;margin-inline:auto;overscroll-behavior-y:contain;transition:background .18s ease,color .18s ease}\nh1{font-size:21px;margin:4px 0 14px;color:#13251f;font-weight:700}\nh2{color:#13251f;margin:18px 0 10px}\n.card{background:linear-gradient(135deg,#0f4c3a 0%,#0d7363 52%,#0284c7 100%);color:white;border-radius:20px;padding:18px;margin-bottom:16px;box-shadow:0 14px 30px -12px rgba(2,132,199,.42)}\n.balance-row{display:flex;align-items:center;justify-content:space-between;gap:12px}\n.muted{color:rgba(209,250,229,.92);font-size:12px;font-weight:500}\n.balance{font-size:31px;font-weight:700;margin:5px 0 14px;overflow-wrap:anywhere;letter-spacing:-.02em;font-variant-numeric:tabular-nums}\n.edit{border:0;background:white;color:#0d6e5d;border-radius:12px;min-width:40px;height:40px;font-size:18px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;box-shadow:0 6px 14px rgba(0,0,0,.18);transition:transform .12s ease}\n.edit:active{opacity:.9;transform:scale(.95)}\n.icon-btn{border:1px solid #d2e3dc;background:white;color:#135142;border-radius:10px;min-width:40px;height:40px;font-size:17px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;transition:transform .12s ease,background .12s ease}\n.icon-btn:active{background:#e9f4f0;transform:scale(.95)}\n.stats{display:grid;grid-template-columns:1fr 1fr;gap:10px;font-size:14px;font-variant-numeric:tabular-nums}\n.stat-tile{background:rgba(255,255,255,.14);border-radius:12px;padding:8px 11px;backdrop-filter:blur(4px)}\n.stat-label{display:flex;align-items:center;gap:6px;font-size:11px;font-weight:500;color:rgba(209,250,229,.92)}\n.stat-tile.right{text-align:right}\n.stat-tile.right .stat-label{justify-content:flex-end;color:rgba(224,242,254,.92)}\n.stat-dot{width:7px;height:7px;border-radius:999px;flex-shrink:0}\n.stat-dot.in{background:#6ee7b7}\n.stat-dot.out{background:#fcd34d}\n.stat-tile b{display:block;margin-top:2px;font-size:15px}\n.panel{background:white;border:1px solid #d7e6e0;border-radius:16px;padding:15px;margin:12px 0;box-shadow:0 8px 24px -14px rgba(15,76,58,.16)}\nlabel{display:block;font-size:13px;font-weight:600;margin:11px 0 6px;color:#13251f}\nlabel:first-of-type{margin-top:2px}\ninput,select,textarea{width:100%;font:inherit;font-size:16px;padding:11px 12px;border:1px solid #c8dbd3;border-radius:10px;background:white;color:#13251f;min-height:44px;transition:border-color .15s ease,box-shadow .15s ease}\ninput:focus,select:focus,textarea:focus{outline:none;border-color:#0d9488;box-shadow:0 0 0 3px rgba(13,148,136,.16)}\ntextarea{min-height:76px;resize:vertical}\nbutton.primary{width:100%;border:0;border-radius:12px;padding:12px;font:inherit;font-weight:700;color:white;background:linear-gradient(90deg,#15803d 0%,#10b981 100%);margin-top:12px;min-height:46px;cursor:pointer;box-shadow:0 8px 18px -6px rgba(16,185,129,.48);transition:transform .12s ease,opacity .12s ease}\nbutton.primary:disabled{opacity:.6}\nbutton.primary:active{opacity:.92;transform:scale(.98)}\nbutton.expense-btn{background:linear-gradient(90deg,#0d9488 0%,#0891b2 52%,#0284c7 100%);box-shadow:0 8px 20px -6px rgba(2,132,199,.54)}\nbutton.danger{background:#c53b42;box-shadow:none}\nbutton.secondary{width:100%;border:1px solid #c6dad2;border-radius:10px;padding:10px 12px;font:inherit;font-size:14px;font-weight:600;color:#135142;background:#f4f9f7;cursor:pointer;min-height:42px;transition:transform .12s ease,background .12s ease}\nbutton.secondary:active{background:#e7f1ed;transform:scale(.98)}\nbutton.btn-sm{border:1px solid #c6dad2;border-radius:9px;padding:8px 10px;font:inherit;font-size:13px;font-weight:600;color:#135142;background:white;cursor:pointer;transition:transform .12s ease}\nbutton.btn-sm:active{transform:scale(.97)}\nbutton.btn-sm.dark{background:#135142;color:white;border-color:#135142}\nbutton.btn-sm.red{color:#c53b42;border-color:#e8c6c8;background:white}\nbutton.btn-sm.green{background:linear-gradient(90deg,#0d9488 0%,#0284c7 100%);color:white;border-color:transparent}\nbutton.btn-sm.red-fill{background:#c53b42;color:white;border-color:#c53b42}\n.tabs{display:flex;gap:5px;background:#e8f1ee;border-radius:11px;padding:4px;margin:10px 0}\n.tabs button{flex:1;border:0;background:transparent;padding:10px 6px;border-radius:8px;font:inherit;font-size:14px;font-weight:600;color:#526a60;min-height:42px;cursor:pointer;transition:background .15s ease,color .15s ease}\n.tabs button.active{background:white;color:#135142;box-shadow:0 2px 6px rgba(15,76,58,.1)}\n.tx{padding:13px 2px;border-bottom:1px solid #e1ece7}\n.tx:last-child{border-bottom:0;padding-bottom:4px}\n.txhead{display:flex;justify-content:space-between;align-items:center;gap:10px;font-weight:600;font-variant-numeric:tabular-nums}\n.tx-title{display:inline-flex;align-items:center;gap:8px;min-width:0}\n.tx-title span.label{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.cat-dot{width:9px;height:9px;border-radius:999px;flex-shrink:0;display:inline-block}\n.plus{color:#059669;white-space:nowrap}\n.minus{color:#d97706;white-space:nowrap}\n.date{font-size:12px;color:#6c8279;margin-top:6px;padding-left:17px}\n.note{font-size:13px;color:#556d63;margin-top:4px;padding-left:17px;white-space:pre-wrap;overflow-wrap:anywhere}\n.nav{position:fixed;bottom:0;left:0;right:0;background:white;border-top:1px solid #d7e6e0;display:flex;justify-content:center;gap:16px;padding:6px max(12px,env(safe-area-inset-right)) calc(8px + env(safe-area-inset-bottom));z-index:5}\n.nav button{border:0;background:transparent;color:#687d74;font:inherit;font-size:13px;padding:8px 24px;min-height:52px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;cursor:pointer;transition:color .15s ease}\n.nav button.active{color:#0d9488;font-weight:700}\n.icon{font-size:18px;line-height:1}\n.hidden{display:none!important}\n.empty{text-align:center;color:#74887f;padding:35px 8px;font-size:14px}\n.error{color:#bd2933;font-size:13px;margin-top:6px;min-height:16px}\n.hint{font-size:12px;color:#556d63;line-height:1.45}\n.dt-row{display:grid;grid-template-columns:1.25fr 1fr;gap:10px;margin-top:11px}\n.dt-row label{margin:0 0 6px}\n.dt-row input{padding:11px 10px;font-size:15px}\n.topbar{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:2px 0 14px}\n.topbar-left{display:flex;align-items:center;gap:10px;min-width:0}\n.topbar-title{min-width:0}\n.topbar-title h1{font-size:19px;margin:0;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.topbar-title .hint{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:1px}\n.avatar-btn{border:0;background:linear-gradient(135deg,#0f4c3a,#0e7490);color:white;border-radius:999px;width:40px;height:40px;font-size:15px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;overflow:hidden;padding:0;transition:transform .12s ease}\n.avatar-btn img,.avatar-lg img{width:100%;height:100%;object-fit:cover;display:block}\n.avatar-btn:active{opacity:.9;transform:scale(.95)}\n.overlay{position:fixed;inset:0;background:rgba(14,31,25,.45);z-index:20;display:flex;justify-content:flex-end}\n.drawer{width:78%;max-width:290px;height:100%;background:white;box-shadow:-8px 0 28px rgba(0,0,0,.16);display:flex;flex-direction:column;position:relative;z-index:21}\n.drawer-head{display:flex;align-items:center;justify-content:space-between;padding:14px 16px;border-bottom:1px solid #e1ece7}\n.drawer-profile{display:flex;align-items:center;gap:12px;margin:12px;padding:12px;border:1px solid #d7e6e0;border-radius:12px;background:#f4f9f7;text-align:left;cursor:pointer;width:calc(100% - 24px);font:inherit}\n.drawer-profile:active{background:#e7f2ee}\n.drawer-empty{flex:1;padding:28px 16px;text-align:center;color:#74887f;font-size:13px}\n.modal-wrap{position:fixed;inset:0;background:rgba(14,31,25,.48);z-index:30;display:flex;align-items:center;justify-content:center;padding:14px}\n.modal{width:100%;max-width:390px;max-height:90vh;overflow-y:auto;background:white;border:1px solid #d7e6e0;border-radius:18px;padding:16px;box-shadow:0 20px 44px rgba(0,0,0,.2)}\n.photo-picker{display:flex;flex-direction:column;align-items:center;gap:6px;margin:10px 0}\n.avatar-lg{width:76px;height:76px;border:2px solid #d7e6e0;padding:0;border-radius:999px;background:linear-gradient(135deg,#0f4c3a,#0e7490);color:white;font-size:24px;font-weight:700;display:flex;align-items:center;justify-content:center;overflow:hidden;position:relative;cursor:pointer}\n.avatar-cam{position:absolute;bottom:0;left:0;right:0;background:rgba(14,31,25,.6);color:white;font-size:11px;padding:2px 0;text-align:center}\n.photo-actions{display:flex;gap:14px;align-items:center}\n.link-btn{border:0;background:transparent;font:inherit;font-size:13px;font-weight:600;padding:2px 4px;cursor:pointer;color:#0d9488}\n.link-btn.remove{color:#c53b42}\n.section-div{margin-top:16px;padding-top:14px;border-top:1px solid #e1ece7}\n.section-head{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:13px;font-weight:700;color:#13251f;margin-bottom:8px}\n.box{border:1px solid #d7e6e0;background:#f4f9f7;border-radius:12px;padding:10px}\n.btn-row{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}\n.btn-row > button{flex:1;min-width:0}\n.lock-screen{position:fixed;inset:0;z-index:50;background:linear-gradient(180deg,#0c251f 0%,#134b42 52%,#0c3852 100%);color:white;display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:44px 20px 30px;overflow-y:auto}\n.lock-avatar-wrap{position:relative;display:inline-flex;align-items:center;justify-content:center}\n.lock-badge{width:68px;height:68px;border-radius:999px;background:rgba(255,255,255,.12);border:2px solid rgba(255,255,255,.26);box-shadow:0 12px 30px rgba(0,0,0,.28);display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:700;overflow:hidden;color:white}\n.lock-badge img{width:100%;height:100%;object-fit:cover;display:block}\n.lock-mini{position:absolute;bottom:-3px;right:-3px;width:24px;height:24px;border-radius:999px;background:#10b981;border:2px solid #0e352c;display:flex;align-items:center;justify-content:center;font-size:11px}\n.pin-dots{display:flex;gap:12px;margin-top:20px;height:44px;padding:0 22px;border-radius:999px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.18);align-items:center;justify-content:center;transition:transform .12s ease}\n.pin-dots.shake{animation:pinShake .32s ease;border-color:rgba(251,191,36,.75)}\n@keyframes pinShake{0%,100%{transform:translateX(0)}20%,60%{transform:translateX(-8px)}40%,80%{transform:translateX(8px)}}\n.pin-dot{width:13px;height:13px;border-radius:999px;border:1.5px solid rgba(255,255,255,.46);background:rgba(255,255,255,.1);transition:transform .12s ease,background .12s ease}\n.pin-dot.filled{background:white;border-color:white;transform:scale(1.12);box-shadow:0 0 12px rgba(255,255,255,.72)}\n.keypad-wrap{width:100%;max-width:276px;padding-bottom:8px}\n.keypad{display:grid;grid-template-columns:repeat(3,1fr);gap:11px}\n.key-btn{height:60px;border:1px solid rgba(255,255,255,.14);border-radius:16px;background:rgba(255,255,255,.12);box-shadow:inset 0 1px 0 rgba(255,255,255,.14);color:white;font:inherit;font-size:22px;font-weight:600;cursor:pointer;font-variant-numeric:tabular-nums;transition:transform .09s ease,background .1s ease}\n.key-btn.alt{background:rgba(255,255,255,.06);border-color:rgba(255,255,255,.09);font-size:13px;font-weight:600;color:#c7e1d5}\n.key-btn:active{background:rgba(255,255,255,.28);transform:scale(.94)}\n.unlock-btn{width:100%;border:0;border-radius:12px;height:44px;margin-top:10px;background:white;color:#14372e;font:inherit;font-size:14px;font-weight:700;cursor:pointer;box-shadow:0 8px 20px rgba(0,0,0,.2);transition:transform .12s ease}\n.unlock-btn:active{transform:scale(.98)}\n.unlock-btn.grad{background:linear-gradient(90deg,#10b981 0%,#0284c7 100%);color:white}\n.unlock-btn:disabled{opacity:.5;box-shadow:none}\n.lock-link{border:0;background:transparent;color:#c7e1d5;font:inherit;font-size:12px;font-weight:600;text-decoration:underline;margin-top:16px;cursor:pointer;padding:4px}\n.lock-card{width:100%;max-width:316px;margin:auto;border-radius:22px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.10);padding:20px;text-align:center;box-shadow:0 18px 40px rgba(0,0,0,.26)}\n.qa-box{margin-top:12px;padding:12px;border-radius:14px;border:1px solid rgba(255,255,255,.16);background:rgba(0,0,0,.16);text-align:left}\n.qa-label{font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:#a7f3d0}\n.qa-question{margin:4px 0 0;font-size:13px;font-weight:600;line-height:1.4;color:white}\n.lock-divider{margin-top:12px;padding-top:12px;border-top:1px solid rgba(255,255,255,.15)}\n.lock-field{width:100%;border:1px solid rgba(255,255,255,.22);border-radius:11px;background:rgba(255,255,255,.12);color:white;padding:10px 12px;font:inherit;font-size:14px;margin-top:10px}\n.lock-field::placeholder{color:rgba(255,255,255,.55)}\n.lock-field:focus{outline:2px solid white;outline-offset:1px;border-color:white}\n.lock-ghost{width:100%;border:1px solid rgba(255,255,255,.2);border-radius:12px;height:40px;margin-top:8px;background:rgba(255,255,255,.08);color:#e2efe9;font:inherit;font-size:12px;font-weight:600;cursor:pointer}\n.lock-danger{width:100%;border:0;border-radius:12px;height:42px;margin-top:10px;background:linear-gradient(90deg,#0d9488 0%,#0284c7 100%);color:white;font:inherit;font-size:13px;font-weight:700;cursor:pointer}\n.pin-input{letter-spacing:4px;font-variant-numeric:tabular-nums}\n.sync-pill{font-size:11px;font-weight:600;color:#526a60}\n.drawer-toggle{display:flex;align-items:center;justify-content:space-between;margin:10px 12px 0;padding:11px 13px;border:1px solid #d7e6e0;border-radius:12px;background:#f4f9f7;width:calc(100% - 24px);font:inherit;font-size:13px;font-weight:600;color:#13251f;cursor:pointer}\n.switch-track{position:relative;display:inline-flex;align-items:center;width:36px;height:20px;border-radius:999px;background:#c6dad2;transition:background .15s ease;flex-shrink:0}\n.switch-thumb{width:16px;height:16px;border-radius:999px;background:white;box-shadow:0 1px 3px rgba(0,0,0,.22);transform:translateX(2px);transition:transform .15s ease}\n.switch-track.on{background:linear-gradient(90deg,#10b981,#0284c7)}\n.switch-track.on .switch-thumb{transform:translateX(18px)}\n.drawer-footer{margin-top:auto;border-top:1px solid #e1ece7;padding:12px 14px calc(12px + env(safe-area-inset-bottom));text-align:center;font-size:11px;line-height:1.5;color:#556d63}\n.drawer-footer a{color:#0d7363;font-weight:600;text-decoration:underline;text-underline-offset:2px}\nbody.dark{background:#0b1310;color:#edf5f1}\nbody.dark h1,body.dark h2,body.dark b,body.dark label,body.dark .section-head,body.dark .txhead .tx-title span.label{color:#edf5f1}\nbody.dark .card{background:linear-gradient(135deg,#0e382d 0%,#104f47 52%,#0c4a6e 100%);border:1px solid #1f4d4b;box-shadow:0 14px 30px -14px rgba(8,145,178,.42)}\nbody.dark .panel,body.dark .modal,body.dark .drawer{background:#131f1b;border-color:#23352e;color:#edf5f1;box-shadow:0 8px 24px -12px rgba(0,0,0,.45)}\nbody.dark .drawer-head,body.dark .drawer-footer,body.dark .section-div,body.dark .tx{border-color:#22322c}\nbody.dark .drawer-profile,body.dark .drawer-toggle,body.dark .box{background:#0e1915;border-color:#24362f;color:#edf5f1}\nbody.dark .drawer-profile b{color:#edf5f1!important}\nbody.dark input,body.dark select,body.dark textarea{background:#0e1714;border-color:#293d35;color:#edf5f1}\nbody.dark input::placeholder,body.dark textarea::placeholder{color:#637e73}\nbody.dark .icon-btn,body.dark button.secondary,body.dark button.btn-sm{background:#162620;border-color:#293d35;color:#d8efe5}\nbody.dark button.btn-sm.red{background:#2a191b;border-color:#4a2b2e;color:#f87171}\nbody.dark button.btn-sm.dark{background:#135142;border-color:#1f6454;color:white}\nbody.dark button.btn-sm.green{background:linear-gradient(90deg,#0d9488 0%,#0284c7 100%);border-color:transparent;color:white}\nbody.dark button.btn-sm.red-fill{background:#c53b42;border-color:#c53b42;color:white}\nbody.dark .tabs{background:#0e1915}\nbody.dark .tabs button{color:#8da89d}\nbody.dark .tabs button.active{background:#1b2e27;color:#e8f6f0}\nbody.dark .nav{background:#101a16;border-top-color:#22322c}\nbody.dark .nav button{color:#86a196}\nbody.dark .nav button.active{color:#34d399}\nbody.dark .plus{color:#34d399}\nbody.dark .minus{color:#fcd34d}\nbody.dark .note,body.dark .hint,body.dark .empty,body.dark .sync-pill,body.dark .drawer-empty,body.dark .drawer-footer{color:#92aea3}\nbody.dark .date{color:#799489}\nbody.dark .error{color:#e05d65}\nbody.dark .drawer-footer a{color:#6ee7b7}\nbody.dark #pinProfileForgotBtn{color:#6ee7b7!important}\n.scope-box{margin-top:8px;padding:10px;border:1px solid #d7e6e0;background:#f4f9f7;border-radius:11px}\n.scope-title{font-size:11px;font-weight:600;color:#556d63;margin-bottom:7px}\n.scope-row{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;border:0;background:transparent;padding:2px 0;font:inherit;text-align:left;cursor:pointer;color:#13251f}\n.scope-row + .scope-row{margin-top:8px;padding-top:8px;border-top:1px solid #e1ece7}\n.scope-row .s-title{display:block;font-size:12px;font-weight:600;color:#13251f}\n.scope-row .s-sub{display:block;font-size:10px;color:#556d63;margin-top:1px}\n.edit-wrap{position:relative;display:inline-flex}\n.edit-lock-badge{position:absolute;bottom:-4px;right:-4px;width:16px;height:16px;border-radius:999px;background:#0d9488;border:2px solid #0d7363;color:white;font-size:8px;display:flex;align-items:center;justify-content:center;pointer-events:none}\n.mini-pin-overlay{position:fixed;inset:0;background:rgba(7,22,18,.52);backdrop-filter:blur(2px);z-index:40;display:flex;align-items:center;justify-content:center;padding:16px}\n.mini-pin-card{width:100%;max-width:268px;background:white;border:1px solid #d7e6e0;border-radius:20px;padding:15px;box-shadow:0 20px 44px -12px rgba(0,0,0,.45)}\n.mini-pin-head{display:flex;align-items:center;justify-content:space-between;gap:8px}\n.mini-pin-title{display:flex;align-items:center;gap:8px;min-width:0;font-size:13px;font-weight:700;color:#13251f}\n.mini-pin-badge{width:28px;height:28px;border-radius:999px;background:linear-gradient(135deg,#0d9488,#0284c7);color:white;display:inline-flex;align-items:center;justify-content:center;font-size:12px;flex-shrink:0}\n.mini-pin-dots{display:flex;gap:10px;height:36px;padding:0 16px;margin:12px auto 0;width:fit-content;border-radius:999px;background:#f1f7f5;border:1px solid #d2e3dc;align-items:center;justify-content:center}\n.mini-pin-dots.shake{animation:pinShake .32s ease;border-color:#f59e0b}\n.mini-pin-dot{width:10px;height:10px;border-radius:999px;border:1.5px solid #9ab8ad;transition:transform .12s ease,background .12s ease}\n.mini-pin-dot.filled{border-color:transparent;background:linear-gradient(135deg,#0d9488,#0284c7);transform:scale(1.14)}\n.mini-pin-msg{min-height:16px;text-align:center;font-size:11px;color:#556d63;margin-top:6px}\n.mini-pin-msg.err{color:#d97706;font-weight:600}\n.mini-keypad{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:10px}\n.mini-key{height:40px;border:1px solid #d8e7e1;border-radius:11px;background:#f4f9f7;color:#13251f;font:inherit;font-size:16px;font-weight:600;cursor:pointer;font-variant-numeric:tabular-nums;transition:transform .09s ease,background .1s ease}\n.mini-key.alt{background:white;border-color:#e0ece7;font-size:11px;color:#556d63}\n.mini-key:active{transform:scale(.94);background:#e3f0ec}\n.mini-pin-forgot{display:block;margin:10px auto 0;border:0;background:transparent;color:#0d7363;font:inherit;font-size:11px;font-weight:600;text-decoration:underline;cursor:pointer;padding:2px 4px}\nbody.dark .scope-box{background:#0e1915;border-color:#24362f}\nbody.dark .scope-title,body.dark .scope-row .s-sub{color:#92aea3}\nbody.dark .scope-row + .scope-row{border-top-color:#22322c}\nbody.dark .scope-row .s-title{color:#edf5f1}\nbody.dark .mini-pin-card{background:#131f1b;border-color:#23352e}\nbody.dark .mini-pin-title{color:#edf5f1}\nbody.dark .mini-pin-dots{background:#0d1714;border-color:#2b4239}\nbody.dark .mini-pin-dot{border-color:#4a6b5e}\nbody.dark .mini-pin-msg{color:#92aea3}\nbody.dark .mini-pin-msg.err{color:#fcd34d}\nbody.dark .mini-key{background:#192823;border-color:#263a33;color:#edf5f1}\nbody.dark .mini-key.alt{background:#101a16;border-color:#22332d;color:#92aea3}\nbody.dark .mini-key:active{background:#22352f}\nbody.dark .mini-pin-forgot{color:#6ee7b7}\n</style>\n</head>\n<body>\n<header class=\"topbar\">\n  <div class=\"topbar-left\">\n    <button id=\"profileBtn\" class=\"avatar-btn\" aria-label=\"Open profile\" title=\"Profile\">\n      <svg width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"8\" r=\"4\"/><path d=\"M20 21a8 8 0 1 0-16 0\"/></svg>\n    </button>\n    <div class=\"topbar-title\">\n      <span id=\"signedInAs\" style=\"display:block;font-size:16px;font-weight:600;color:#5c6d64;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer\">Set your name</span>\n    </div>\n  </div>\n  <button id=\"menuBtn\" class=\"icon-btn\" aria-label=\"Open menu\" title=\"Menu\">\n    <svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><line x1=\"4\" y1=\"6\" x2=\"20\" y2=\"6\"/><line x1=\"4\" y1=\"12\" x2=\"20\" y2=\"12\"/><line x1=\"4\" y1=\"18\" x2=\"20\" y2=\"18\"/></svg>\n  </button>\n</header>\n\n<section id=\"home\">\n  <div class=\"card\">\n    <div class=\"balance-row\">\n      <div>\n        <div class=\"muted\">Total Available Balance</div>\n        <div class=\"balance\" id=\"balance\">৳0</div>\n      </div>\n      <span class=\"edit-wrap\">\n        <button class=\"edit\" id=\"openAdd\" aria-label=\"Add money\" title=\"Add money\">✎</button>\n        <span id=\"openAddLockBadge\" class=\"edit-lock-badge hidden\" aria-hidden=\"true\">🔒</span>\n      </span>\n    </div>\n    <div class=\"stats\">\n      <div class=\"stat-tile\">\n        <div class=\"stat-label\"><span class=\"stat-dot in\"></span><span>Total Added</span></div>\n        <b id=\"income\">৳0</b>\n      </div>\n      <div class=\"stat-tile right\">\n        <div class=\"stat-label\"><span>Total Spent</span><span class=\"stat-dot out\"></span></div>\n        <b id=\"spent\">৳0</b>\n      </div>\n    </div>\n  </div>\n\n  <section class=\"panel hidden\" id=\"addPanel\">\n    <div class=\"balance-row\" style=\"margin-bottom:6px\">\n      <b>Add Money</b>\n      <button class=\"icon-btn\" id=\"closeAdd\" aria-label=\"Close\" title=\"Close\">×</button>\n    </div>\n    <label for=\"addAmount\">Amount (৳)</label>\n    <input id=\"addAmount\" type=\"number\" min=\"0.01\" step=\"any\" inputmode=\"decimal\" placeholder=\"Enter amount\">\n    <div class=\"dt-row\">\n      <div>\n        <label for=\"addDate\">Date</label>\n        <input id=\"addDate\" type=\"date\">\n      </div>\n      <div>\n        <label for=\"addTime\">Time</label>\n        <input id=\"addTime\" type=\"time\">\n      </div>\n    </div>\n    <label for=\"addNote\">Note (Optional)</label>\n    <input id=\"addNote\" maxlength=\"500\" placeholder=\"Enter a note (optional)\">\n    <div class=\"error\" id=\"addError\"></div>\n    <button class=\"primary\" id=\"saveAdd\">Save Money</button>\n  </section>\n\n  <h2 style=\"font-size:18px\">Expense Entry</h2>\n  <section class=\"panel\">\n    <label for=\"expenseAmount\">Amount (৳)</label>\n    <input id=\"expenseAmount\" type=\"number\" min=\"0.01\" step=\"any\" inputmode=\"decimal\" placeholder=\"Enter expense amount\">\n    <label for=\"category\">Expense Category <span style=\"color:#0284c7\">*</span></label>\n    <select id=\"category\" required>\n      <option value=\"\">Select</option>\n      <option value=\"Fuel\">Fuel</option>\n      <option value=\"House Rent\">House Rent</option>\n      <option value=\"Electricity Bill\">Electricity Bill</option>\n      <option value=\"Groceries\">Groceries</option>\n      <option value=\"Mini Spends\">Mini Spends</option>\n    </select>\n    <div class=\"dt-row\">\n      <div>\n        <label for=\"expenseDate\">Date</label>\n        <input id=\"expenseDate\" type=\"date\">\n      </div>\n      <div>\n        <label for=\"expenseTime\">Time</label>\n        <input id=\"expenseTime\" type=\"time\">\n      </div>\n    </div>\n    <label for=\"expenseNote\">Expense Note</label>\n    <textarea id=\"expenseNote\" maxlength=\"500\" placeholder=\"Describe the expense\"></textarea>\n    <div class=\"error\" id=\"expenseError\"></div>\n    <button class=\"primary expense-btn\" id=\"saveExpense\">Add Expense</button>\n  </section>\n</section>\n\n<section id=\"historyPage\" class=\"hidden\">\n  <h2 style=\"font-size:21px;margin-top:4px\">Transaction History</h2>\n  <div class=\"tabs\" role=\"tablist\">\n    <button class=\"active\" data-filter=\"All\" role=\"tab\">All</button>\n    <button data-filter=\"Added\" role=\"tab\">Added</button>\n    <button data-filter=\"Expense\" role=\"tab\">Expense</button>\n  </div>\n  <div class=\"panel\" id=\"transactions\"><div class=\"empty\">No transactions yet.</div></div>\n</section>\n\n<nav class=\"nav\" id=\"mainNav\">\n  <button id=\"homeNav\" class=\"active\"><span class=\"icon\">▣</span><span>Home</span></button>\n  <button id=\"historyNav\"><span class=\"icon\">◷</span><span>Transaction History</span></button>\n</nav>\n\n<div id=\"menuOverlay\" class=\"overlay hidden\" role=\"dialog\" aria-modal=\"true\" aria-label=\"App menu\">\n  <aside class=\"drawer\">\n    <div class=\"drawer-head\">\n      <b style=\"font-size:16px\">Menu</b>\n      <button id=\"closeMenu\" class=\"icon-btn\" aria-label=\"Close menu\" title=\"Close\">×</button>\n    </div>\n    <button id=\"drawerProfileBtn\" class=\"drawer-profile\" type=\"button\">\n      <span id=\"drawerAvatar\" class=\"avatar-btn\" style=\"pointer-events:none\"></span>\n      <span style=\"min-width:0\">\n        <b id=\"drawerProfileName\" style=\"display:block;font-size:14px;color:#17221d;white-space:nowrap;overflow:hidden;text-overflow:ellipsis\">My Profile</b>\n        <span id=\"drawerProfileContact\" class=\"hint\" style=\"display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis\">Tap to edit profile</span>\n      </span>\n    </button>\n    <button id=\"darkModeToggle\" class=\"drawer-toggle\" type=\"button\" role=\"switch\" aria-checked=\"false\">\n      <span>Dark Mode</span>\n      <span id=\"darkModeTrack\" class=\"switch-track\"><span class=\"switch-thumb\"></span></span>\n    </button>\n    <div class=\"drawer-empty\">More sections coming soon.</div>\n    <div class=\"drawer-footer\">\n      Any idea? Share with us. Call <a href=\"tel:01977668660\">01977-668660</a>\n    </div>\n  </aside>\n</div>\n\n<div id=\"profileOverlay\" class=\"modal-wrap hidden\" role=\"dialog\" aria-modal=\"true\" aria-label=\"Profile and Account\">\n  <div class=\"modal\">\n    <div class=\"balance-row\">\n      <b style=\"font-size:16px\">Profile &amp; Account</b>\n      <button id=\"closeProfile\" class=\"icon-btn\" aria-label=\"Close profile\" title=\"Close\">×</button>\n    </div>\n    <div class=\"photo-picker\">\n      <button id=\"profileAvatarLg\" type=\"button\" class=\"avatar-lg\" aria-label=\"Choose profile photo\"></button>\n      <div class=\"photo-actions\">\n        <button id=\"choosePhotoBtn\" type=\"button\" class=\"link-btn\">Add Photo</button>\n        <button id=\"removePhotoBtn\" type=\"button\" class=\"link-btn remove hidden\">Remove</button>\n      </div>\n      <span class=\"hint\" style=\"font-size:11px\">Photo stays saved on this device</span>\n      <input id=\"profilePhotoFile\" type=\"file\" accept=\"image/*\" class=\"hidden\">\n    </div>\n    <label for=\"profileName\">Name</label>\n    <input id=\"profileName\" type=\"text\" maxlength=\"80\" placeholder=\"Enter your name\">\n    <label for=\"profileContact\">Phone / Email <span style=\"font-weight:400;color:#68776e\">(Optional)</span></label>\n    <input id=\"profileContact\" type=\"text\" maxlength=\"120\" placeholder=\"e.g. 017XX-XXXXXX\">\n    <button class=\"primary\" id=\"saveProfile\">Save Profile</button>\n\n    <div class=\"section-div\">\n      <div class=\"section-head\">\n        <span>Cloud Sync (Multi-Phone)</span>\n        <span id=\"cloudStatusBadge\" class=\"sync-pill\">Offline</span>\n      </div>\n      <div id=\"cloudSignedOutBox\">\n        <p class=\"hint\" style=\"margin:0 0 8px\">Sign in with Email to sync balance, history &amp; PIN lock across phones.</p>\n        <input id=\"authEmail\" type=\"email\" placeholder=\"Email address\" autocomplete=\"email\">\n        <input id=\"authPassword\" type=\"password\" placeholder=\"Password (min 6 chars)\" style=\"margin-top:8px\" autocomplete=\"current-password\">\n        <div class=\"error\" id=\"authError\"></div>\n        <div class=\"btn-row\">\n          <button id=\"authSignInBtn\" type=\"button\" class=\"btn-sm dark\">Sign In</button>\n          <button id=\"authSignUpBtn\" type=\"button\" class=\"btn-sm green\">Create Account</button>\n        </div>\n      </div>\n      <div id=\"cloudSignedInBox\" class=\"box hidden\">\n        <div id=\"cloudEmailLabel\" style=\"font-size:13px;font-weight:700;color:#17221d;overflow:hidden;text-overflow:ellipsis\"></div>\n        <div id=\"cloudSyncMsg\" class=\"hint\" style=\"margin-top:2px\">Ready to sync</div>\n        <div id=\"cloudVerifyBox\" class=\"hidden\" style=\"margin-top:8px\">\n          <p class=\"hint\" style=\"color:#bd2933;margin:0 0 6px\">Verify your email once to enable cloud writes.</p>\n          <div class=\"btn-row\" style=\"margin-top:0\">\n            <button id=\"sendVerifyBtn\" type=\"button\" class=\"btn-sm\">Send Verify Email</button>\n            <button id=\"checkVerifyBtn\" type=\"button\" class=\"btn-sm green\">I Verified</button>\n          </div>\n        </div>\n        <div class=\"btn-row\">\n          <button id=\"syncNowBtn\" type=\"button\" class=\"btn-sm dark\">Sync Now</button>\n          <button id=\"authSignOutBtn\" type=\"button\" class=\"btn-sm red\">Sign Out</button>\n        </div>\n        <div class=\"scope-box\" style=\"margin-top:8px\">\n          <button id=\"firstWinsToggle\" type=\"button\" class=\"scope-row\" role=\"switch\" aria-checked=\"true\" style=\"border-top:0;padding-top:0;margin-top:0\">\n            <span>\n              <span class=\"s-title\">First Entry Wins</span>\n              <span id=\"firstWinsSub\" class=\"s-sub\">Offline clash: keep whichever phone saves first</span>\n            </span>\n            <span id=\"firstWinsTrack\" class=\"switch-track on\"><span class=\"switch-thumb\"></span></span>\n          </button>\n        </div>\n        <div class=\"error\" id=\"cloudError\"></div>\n      </div>\n    </div>\n\n    <div class=\"section-div\">\n      <div class=\"section-head\">\n        <span>App PIN Lock (4–6 digits)</span>\n        <span id=\"pinStatusBadge\" class=\"sync-pill\">OFF</span>\n      </div>\n      <div id=\"pinIdleBox\">\n        <button id=\"pinOpenSetBtn\" type=\"button\" class=\"secondary\">Set 4–6 Digit PIN</button>\n        <div id=\"pinManageRow\" class=\"btn-row hidden\" style=\"margin-top:0\">\n          <button id=\"pinLockNowBtn\" type=\"button\" class=\"btn-sm dark\">Lock Now</button>\n          <button id=\"pinOpenChangeBtn\" type=\"button\" class=\"btn-sm\">Change</button>\n          <button id=\"pinOpenDisableBtn\" type=\"button\" class=\"btn-sm red\">Disable</button>\n        </div>\n        <div id=\"pinScopeBox\" class=\"scope-box hidden\">\n          <div class=\"scope-title\">Use PIN for</div>\n          <button id=\"scopeAppToggle\" type=\"button\" class=\"scope-row\" role=\"switch\" aria-checked=\"true\">\n            <span>\n              <span class=\"s-title\">App Lock</span>\n              <span class=\"s-sub\">Ask PIN when opening app</span>\n            </span>\n            <span id=\"scopeAppTrack\" class=\"switch-track on\"><span class=\"switch-thumb\"></span></span>\n          </button>\n          <button id=\"scopeBalanceToggle\" type=\"button\" class=\"scope-row\" role=\"switch\" aria-checked=\"false\">\n            <span>\n              <span class=\"s-title\">Balance Edit Lock</span>\n              <span class=\"s-sub\">Compact PIN popup to add/edit balance</span>\n            </span>\n            <span id=\"scopeBalanceTrack\" class=\"switch-track\"><span class=\"switch-thumb\"></span></span>\n          </button>\n          <div id=\"scopePausedNote\" class=\"hint hidden\" style=\"font-size:10px;color:#d97706;margin-top:6px\">Both switches are off — turn one on to use your saved PIN.</div>\n        </div>\n      </div>\n      <div id=\"pinFormBox\" class=\"box hidden\">\n        <input id=\"pinCurrentInput\" class=\"pin-input hidden\" type=\"password\" inputmode=\"numeric\" maxlength=\"6\" placeholder=\"Current PIN\">\n        <input id=\"pinNewInput\" class=\"pin-input\" type=\"password\" inputmode=\"numeric\" maxlength=\"6\" placeholder=\"New 4–6 digit PIN\" style=\"margin-top:6px\">\n        <input id=\"pinConfirmInput\" class=\"pin-input\" type=\"password\" inputmode=\"numeric\" maxlength=\"6\" placeholder=\"Confirm PIN\" style=\"margin-top:6px\">\n        <div class=\"error\" id=\"pinFormError\"></div>\n        <div class=\"btn-row\">\n          <button id=\"pinSaveBtn\" type=\"button\" class=\"btn-sm green\">Save PIN</button>\n          <button id=\"pinCancelBtn\" type=\"button\" class=\"btn-sm\">Cancel</button>\n        </div>\n        <button id=\"pinProfileForgotBtn\" type=\"button\" class=\"link-btn hidden\" style=\"width:100%;text-align:center;font-size:12px;color:#173f35;text-decoration:underline;margin-top:6px\">Forgot current PIN?</button>\n      </div>\n      <div class=\"box\" style=\"margin-top:10px\">\n        <div class=\"section-head\" style=\"margin-bottom:4px\">\n          <span style=\"font-size:12px\">Recovery Q&amp;A</span>\n          <span id=\"qaStatusBadge\" class=\"sync-pill\">Not set</span>\n        </div>\n        <div id=\"qaIdleBox\">\n          <div id=\"qaQuestionPreview\" class=\"hint hidden\" style=\"font-size:11px;margin-bottom:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis\"></div>\n          <button id=\"qaOpenBtn\" type=\"button\" class=\"secondary\" style=\"min-height:36px;padding:7px 10px;font-size:12px\">Set Recovery Q&amp;A</button>\n        </div>\n        <div id=\"qaFormBox\" class=\"hidden\" style=\"margin-top:6px\">\n          <input id=\"qaQuestionInput\" type=\"text\" maxlength=\"160\" placeholder=\"Your own question (e.g. Favorite food?)\" style=\"min-height:38px;font-size:13px;padding:8px 10px\">\n          <input id=\"qaAnswerInput\" type=\"text\" maxlength=\"120\" placeholder=\"Your secret answer\" style=\"min-height:38px;font-size:13px;padding:8px 10px;margin-top:6px\">\n          <div class=\"hint\" style=\"font-size:10px;margin-top:5px\">Answer is saved securely as a hash (case-insensitive).</div>\n          <div class=\"error\" id=\"qaFormError\" style=\"font-size:12px\"></div>\n          <div class=\"btn-row\" style=\"margin-top:6px\">\n            <button id=\"qaSaveBtn\" type=\"button\" class=\"btn-sm green\">Save Q&amp;A</button>\n            <button id=\"qaCancelBtn\" type=\"button\" class=\"btn-sm\">Cancel</button>\n          </div>\n        </div>\n      </div>\n    </div>\n  </div>\n</div>\n\n<div id=\"balancePinOverlay\" class=\"mini-pin-overlay hidden\" role=\"dialog\" aria-modal=\"true\" aria-label=\"Enter PIN to edit balance\">\n  <div class=\"mini-pin-card\">\n    <div class=\"mini-pin-head\">\n      <div class=\"mini-pin-title\">\n        <span class=\"mini-pin-badge\" aria-hidden=\"true\">🔒</span>\n        <span>PIN to Edit Balance</span>\n      </div>\n      <button id=\"closeBalancePin\" type=\"button\" class=\"icon-btn\" style=\"min-width:28px;height:28px;font-size:14px;border-radius:8px\" aria-label=\"Close\">×</button>\n    </div>\n    <div id=\"miniPinDots\" class=\"mini-pin-dots\"></div>\n    <div id=\"miniPinMsg\" class=\"mini-pin-msg\">Auto-opens on correct PIN</div>\n    <div id=\"miniPinKeypad\" class=\"mini-keypad\">\n      <button type=\"button\" class=\"mini-key\" data-key=\"1\">1</button>\n      <button type=\"button\" class=\"mini-key\" data-key=\"2\">2</button>\n      <button type=\"button\" class=\"mini-key\" data-key=\"3\">3</button>\n      <button type=\"button\" class=\"mini-key\" data-key=\"4\">4</button>\n      <button type=\"button\" class=\"mini-key\" data-key=\"5\">5</button>\n      <button type=\"button\" class=\"mini-key\" data-key=\"6\">6</button>\n      <button type=\"button\" class=\"mini-key\" data-key=\"7\">7</button>\n      <button type=\"button\" class=\"mini-key\" data-key=\"8\">8</button>\n      <button type=\"button\" class=\"mini-key\" data-key=\"9\">9</button>\n      <button type=\"button\" class=\"mini-key alt\" data-key=\"clear\">Clear</button>\n      <button type=\"button\" class=\"mini-key\" data-key=\"0\">0</button>\n      <button type=\"button\" class=\"mini-key alt\" data-key=\"del\" aria-label=\"Delete digit\">⌫</button>\n    </div>\n    <button id=\"miniPinForgotBtn\" type=\"button\" class=\"mini-pin-forgot\">Forgot PIN?</button>\n  </div>\n</div>\n\n<div id=\"pinLockOverlay\" class=\"lock-screen hidden\" role=\"dialog\" aria-modal=\"true\" aria-label=\"Enter App PIN\">\n  <div id=\"lockKeypadView\" style=\"width:100%;flex:1;display:flex;flex-direction:column;align-items:center;justify-content:space-between\">\n    <div style=\"text-align:center;display:flex;flex-direction:column;align-items:center;padding-top:10px\">\n      <div class=\"lock-avatar-wrap\">\n        <div id=\"lockAvatarBadge\" class=\"lock-badge\">🔒</div>\n        <span class=\"lock-mini\" aria-hidden=\"true\">🔒</span>\n      </div>\n      <div id=\"lockUserName\" style=\"font-size:12px;font-weight:600;color:#a9cfc0;margin-top:12px\" class=\"hidden\"></div>\n      <h2 style=\"color:white;margin:4px 0 2px;font-size:21px;letter-spacing:-0.01em\">Unlock App</h2>\n      <div class=\"muted\" style=\"font-size:12px\">Enter your 4–6 digit security PIN</div>\n      <div id=\"pinDots\" class=\"pin-dots\"></div>\n      <div id=\"pinUnlockError\" style=\"color:#fde68a;font-size:12px;font-weight:500;min-height:18px;margin-top:10px\">Auto-unlocks on correct PIN</div>\n    </div>\n    <div class=\"keypad-wrap\">\n      <div class=\"keypad\" id=\"pinKeypad\">\n        <button type=\"button\" class=\"key-btn\" data-key=\"1\">1</button>\n        <button type=\"button\" class=\"key-btn\" data-key=\"2\">2</button>\n        <button type=\"button\" class=\"key-btn\" data-key=\"3\">3</button>\n        <button type=\"button\" class=\"key-btn\" data-key=\"4\">4</button>\n        <button type=\"button\" class=\"key-btn\" data-key=\"5\">5</button>\n        <button type=\"button\" class=\"key-btn\" data-key=\"6\">6</button>\n        <button type=\"button\" class=\"key-btn\" data-key=\"7\">7</button>\n        <button type=\"button\" class=\"key-btn\" data-key=\"8\">8</button>\n        <button type=\"button\" class=\"key-btn\" data-key=\"9\">9</button>\n        <button type=\"button\" class=\"key-btn alt\" data-key=\"clear\">Clear</button>\n        <button type=\"button\" class=\"key-btn\" data-key=\"0\">0</button>\n        <button type=\"button\" class=\"key-btn alt\" data-key=\"del\" aria-label=\"Delete digit\">⌫</button>\n      </div>\n      <div style=\"text-align:center\">\n        <button id=\"pinForgotBtn\" type=\"button\" class=\"lock-link\">Forgot PIN?</button>\n      </div>\n    </div>\n  </div>\n\n  <div id=\"lockForgotView\" class=\"lock-card hidden\">\n    <div class=\"lock-badge\" style=\"width:52px;height:52px;margin:0 auto;font-size:22px\">🔑</div>\n    <h3 style=\"margin:12px 0 4px;font-size:18px\">Reset Forgotten PIN</h3>\n    <div id=\"forgotQaSection\" class=\"qa-box hidden\">\n      <div class=\"qa-label\">Security Question</div>\n      <p id=\"forgotQaQuestionText\" class=\"qa-question\"></p>\n      <input id=\"forgotQaAnswerInput\" class=\"lock-field\" type=\"text\" placeholder=\"Type your answer\" style=\"margin-top:8px\">\n      <div id=\"forgotQaError\" style=\"color:#fde68a;font-size:12px;min-height:15px;margin-top:6px\"></div>\n      <button id=\"forgotQaVerifyBtn\" type=\"button\" class=\"unlock-btn grad\" style=\"margin-top:6px;height:40px;font-size:13px\">Verify Answer</button>\n    </div>\n    <div id=\"forgotBackupWrap\" style=\"margin-top:8px\">\n      <div id=\"forgotCloudSection\" class=\"hidden\">\n        <p id=\"forgotCloudDesc\" style=\"margin:0;font-size:12px;line-height:1.5;color:#c7e1d5\">Enter your account password to create a new PIN or remove the lock on all synced phones.</p>\n        <div id=\"forgotCloudEmail\" style=\"margin-top:8px;padding:7px 10px;border-radius:10px;background:rgba(0,0,0,.18);border:1px solid rgba(255,255,255,.12);font-size:12px;overflow:hidden;text-overflow:ellipsis\"></div>\n        <input id=\"forgotPasswordInput\" class=\"lock-field\" type=\"password\" placeholder=\"Account password\" autocomplete=\"current-password\">\n        <div id=\"forgotCloudError\" style=\"color:#fde68a;font-size:12px;min-height:15px;margin-top:6px\"></div>\n        <button id=\"forgotVerifyBtn\" type=\"button\" class=\"unlock-btn\" style=\"margin-top:6px;height:42px;font-size:13px\">Verify Password</button>\n        <button id=\"forgotSignOutBtn\" type=\"button\" class=\"lock-ghost\">Sign out instead</button>\n      </div>\n      <div id=\"forgotLocalSection\" class=\"hidden\">\n        <p id=\"forgotLocalDesc\" style=\"margin:0;font-size:12px;line-height:1.5;color:#c7e1d5\">No cloud account is linked. Resetting will clear the local PIN on this device while keeping your saved money records intact.</p>\n        <button id=\"forgotLocalResetBtn\" type=\"button\" class=\"lock-danger\">Reset Local PIN &amp; Unlock</button>\n      </div>\n    </div>\n    <button id=\"forgotBackBtn\" type=\"button\" class=\"lock-link\" style=\"text-decoration:none;margin-top:12px\">← Back to PIN</button>\n  </div>\n\n  <div id=\"lockNewPinView\" class=\"lock-card hidden\">\n    <div class=\"lock-badge\" style=\"width:52px;height:52px;margin:0 auto;background:linear-gradient(135deg,#10b981,#0284c7);font-size:22px\">✓</div>\n    <h3 style=\"margin:12px 0 4px;font-size:18px\">Verified</h3>\n    <p style=\"margin:0 0 8px;font-size:12px;color:#c7e1d5\">Set a new 4–6 digit PIN or remove the lock.</p>\n    <input id=\"resetNewPinInput\" class=\"lock-field pin-input\" type=\"password\" inputmode=\"numeric\" maxlength=\"6\" placeholder=\"New 4–6 digit PIN\">\n    <input id=\"resetConfirmPinInput\" class=\"lock-field pin-input\" type=\"password\" inputmode=\"numeric\" maxlength=\"6\" placeholder=\"Confirm new PIN\">\n    <div id=\"resetNewPinError\" style=\"color:#fde68a;font-size:12px;min-height:16px;margin-top:8px\"></div>\n    <button id=\"resetSaveNewPinBtn\" type=\"button\" class=\"unlock-btn\" style=\"margin-top:8px;height:44px;font-size:13px\">Save New PIN &amp; Unlock</button>\n    <button id=\"resetRemovePinBtn\" type=\"button\" class=\"lock-ghost\" style=\"color:#fde68a\">Remove PIN &amp; Unlock</button>\n  </div>\n</div>\n\n<div id=\"sessionBlockedOverlay\" class=\"lock-screen hidden\" role=\"dialog\" aria-modal=\"true\" aria-label=\"Account active on another device\" style=\"z-index:1100\">\n  <div class=\"lock-card\">\n    <div class=\"lock-badge\" style=\"width:52px;height:52px;margin:0 auto;background:linear-gradient(135deg,#f59e0b,#ea580c);font-size:22px\">📱</div>\n    <h3 style=\"margin:12px 0 4px;font-size:18px;color:white\">Active on another device</h3>\n    <p style=\"margin:0 0 14px;font-size:12px;line-height:1.5;color:#d1ebe2\">\n      Your account is currently open on <strong id=\"sessionBlockedDeviceLabel\" style=\"color:white\">another phone</strong>. Only one device can stay logged in at a time.\n    </p>\n    <button id=\"sessionSwitchBtn\" type=\"button\" class=\"unlock-btn\" style=\"margin-top:0;height:44px;font-size:13px;background:linear-gradient(90deg,#10b981,#0284c7);color:white\">Switch to This Device</button>\n    <button id=\"sessionRetryBtn\" type=\"button\" class=\"lock-ghost\" style=\"margin-top:8px\">Try Again</button>\n    <button id=\"sessionSignOutBtn\" type=\"button\" class=\"lock-ghost\" style=\"margin-top:8px;color:#fde68a\">Sign Out</button>\n  </div>\n</div>\n\n<script>\nconst $ = id => document.getElementById(id);\nconst STORAGE_KEY = 'moneyTrackerData_offline_local';\nconst AUTH_KEY = 'moneyTrackerCloudAuth_v1';\nconst FIREBASE_PROJECT_ID = 'gen-lang-client-0180214258';\nconst FIREBASE_DB_ID = 'ai-studio-mtbysayed-88df4784-e12c-471b-9bff-663ebf79af24';\nconst FIREBASE_API_KEY = 'AIzaSyC7AuB8rpfMzMB-2rekki4_PlqtkAHnWDI';\nconst FIRESTORE_BASE = 'https://firestore.googleapis.com/v1/projects/' + FIREBASE_PROJECT_ID + '/databases/' + FIREBASE_DB_ID + '/documents';\nconst FIRESTORE_DOC_PREFIX = 'projects/' + FIREBASE_PROJECT_ID + '/databases/' + FIREBASE_DB_ID + '/documents/';\nconst hasBridge = typeof window.AndroidBridge !== 'undefined' && window.AndroidBridge !== null;\n\nlet data = {\n  balance: 0,\n  income: 0,\n  spent: 0,\n  history: [],\n  profile: { name: '', contact: '', photo: '' },\n  pinLock: { pinEnabled: false, pinHash: '', pinSalt: '', pinLength: 0, pinQuestion: '', pinAnswerHash: '', pinAnswerSalt: '' }\n};\nlet authSession = null; // { uid, email, idToken, refreshToken, expiresAt, emailVerified }\nlet draftPhoto = '';\nlet filter = 'All';\nlet currentPage = 'home';\nlet pinMode = 'idle';\nlet pinEntry = '';\nlet pinFailCount = 0;\nlet pinCooldownUntil = 0;\nlet pinVerifySeq = 0;\nlet pinClearTimer = null;\nlet pinPurpose = 'app'; // 'app' | 'balance'\nlet isLocked = false;\nlet unlockedThisSession = false;\nconst PIN_SCOPE_KEY = 'moneyTrackerPinScope_local';\nconst DEVICE_ID_KEY = 'moneyTrackerDeviceId_local';\nconst PENDING_OPS_KEY = 'moneyTrackerPendingOps_local';\nconst SYNC_META_KEY = 'moneyTrackerSyncMeta_local';\nlet pinScope = { lockApp: true, lockBalance: false };\nlet deviceId = '';\nconst DEVICE_LABEL = hasBridge ? 'Android App' : 'Mobile Web';\nlet pendingOps = [];\nlet syncMeta = { syncVersion: 0, firstWinsMode: true };\nlet cloudBase = { balance: 0, income: 0, spent: 0, history: [] };\nlet sessionBlocked = false;\nlet sessionBlockedLabel = '';\nlet flushInFlight = false;\n\nfunction readPinScope() {\n  try {\n    const raw = localStorage.getItem(PIN_SCOPE_KEY);\n    if (raw) {\n      const p = JSON.parse(raw);\n      pinScope = { lockApp: p && p.lockApp !== false, lockBalance: Boolean(p && p.lockBalance) };\n    }\n  } catch (e) {}\n}\nfunction savePinScope() {\n  try { localStorage.setItem(PIN_SCOPE_KEY, JSON.stringify(pinScope)); } catch (e) {}\n}\nfunction initDeviceId() {\n  try {\n    const existing = localStorage.getItem(DEVICE_ID_KEY);\n    if (existing && /^[a-zA-Z0-9_\\-]{8,120}$/.test(existing)) { deviceId = existing; return; }\n    deviceId = 'dev_' + Math.random().toString(36).slice(2, 10) + '_' + Date.now().toString(36);\n    localStorage.setItem(DEVICE_ID_KEY, deviceId);\n  } catch (e) {\n    deviceId = 'dev_' + Date.now().toString(36);\n  }\n}\nfunction readPendingOps() {\n  try {\n    const raw = localStorage.getItem(PENDING_OPS_KEY);\n    const parsed = raw ? JSON.parse(raw) : [];\n    pendingOps = Array.isArray(parsed)\n      ? parsed.filter(op => op && typeof op.id === 'string' && /^[a-zA-Z0-9_\\-]+$/.test(op.id) && (op.mode === 'add' || op.mode === 'expense') && Number(op.amount) > 0)\n      : [];\n  } catch (e) { pendingOps = []; }\n}\nfunction savePendingOps() {\n  try { localStorage.setItem(PENDING_OPS_KEY, JSON.stringify(pendingOps)); } catch (e) {}\n}\nfunction readSyncMeta() {\n  try {\n    const raw = localStorage.getItem(SYNC_META_KEY);\n    if (raw) {\n      const p = JSON.parse(raw);\n      syncMeta = {\n        syncVersion: Math.max(0, Math.floor(Number(p && p.syncVersion) || 0)),\n        firstWinsMode: p ? p.firstWinsMode !== false : true\n      };\n    }\n  } catch (e) {}\n}\nfunction saveSyncMeta() {\n  try {\n    localStorage.setItem(SYNC_META_KEY, JSON.stringify({\n      syncVersion: Math.max(0, Math.floor(Number(syncMeta.syncVersion) || 0)),\n      firstWinsMode: Boolean(syncMeta.firstWinsMode)\n    }));\n  } catch (e) {}\n}\nfunction applyPendingOverlay(base) {\n  if (!pendingOps.length) return base;\n  const knownIds = new Set((base.history || []).map(h => h && h.id).filter(Boolean));\n  let balance = Number(base.balance || 0);\n  let income = Number(base.income || 0);\n  let spent = Number(base.spent || 0);\n  const overlaid = [];\n  for (const op of pendingOps) {\n    if (knownIds.has(op.id)) continue;\n    if (op.mode === 'add') {\n      balance = round2(balance + op.amount);\n      income = round2(income + op.amount);\n    } else {\n      balance = Math.max(0, round2(balance - op.amount));\n      spent = round2(spent + op.amount);\n    }\n    overlaid.push({\n      id: op.id,\n      mode: op.mode,\n      amount: op.amount,\n      category: op.mode === 'expense' ? op.category : undefined,\n      note: op.note,\n      date: op.dateLabel,\n      createdAtMs: op.clientCreatedAtMs\n    });\n  }\n  if (!overlaid.length) return base;\n  const mergedHistory = overlaid.reverse().concat(base.history || []);\n  mergedHistory.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));\n  return { balance: clampBalance(balance), income: clampBalance(income), spent: clampBalance(spent), history: mergedHistory };\n}\nfunction isOnline() {\n  return typeof navigator === 'undefined' || navigator.onLine !== false;\n}\nfunction setSessionBlockedState(blocked, label) {\n  sessionBlocked = Boolean(blocked);\n  sessionBlockedLabel = label || '';\n  const show = sessionBlocked && Boolean(authSession) && isOnline();\n  $('sessionBlockedDeviceLabel').textContent = sessionBlockedLabel || 'another phone';\n  $('sessionBlockedOverlay').classList.toggle('hidden', !show);\n}\n\nconst CATEGORY_COLORS = {\n  'Fuel': '#f59e0b',\n  'House Rent': '#6366f1',\n  'Electricity Bill': '#0ea5e9',\n  'Groceries': '#10b981',\n  'Mini Spends': '#8b5cf6'\n};\n\nconst USER_ICON_SVG = '<svg width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"8\" r=\"4\"/><path d=\"M20 21a8 8 0 1 0-16 0\"/></svg>';\nconst USER_ICON_LG = '<svg width=\"28\" height=\"28\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"8\" r=\"4\"/><path d=\"M20 21a8 8 0 1 0-16 0\"/></svg>';\n\nfunction sha256Fallback(ascii) {\n  function rrot(v, a) { return (v >>> a) | (v << (32 - a)); }\n  var mathPow = Math.pow, maxWord = mathPow(2, 32), i, j, result = '';\n  var words = [], asciiBitLength = ascii.length * 8;\n  var hash = [], k = [], primeCounter = 0, isComposite = {};\n  for (var candidate = 2; primeCounter < 64; candidate++) {\n    if (!isComposite[candidate]) {\n      for (i = 0; i < 313; i += candidate) isComposite[i] = candidate;\n      hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;\n      k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;\n    }\n  }\n  ascii += '\\x80';\n  while (ascii.length % 64 - 56) ascii += '\\x00';\n  for (i = 0; i < ascii.length; i++) {\n    j = ascii.charCodeAt(i);\n    words[i >> 2] |= j << ((3 - i) % 4) * 8;\n  }\n  words[words.length] = (asciiBitLength / maxWord) | 0;\n  words[words.length] = asciiBitLength;\n  for (j = 0; j < words.length;) {\n    var w = words.slice(j, j += 16), oldHash = hash.slice(0);\n    for (i = 0; i < 64; i++) {\n      var w15 = w[i - 15], w2 = w[i - 2];\n      var a = hash[0], e = hash[4];\n      var t1 = hash[7] + (rrot(e, 6) ^ rrot(e, 11) ^ rrot(e, 25)) + ((e & hash[5]) ^ ((~e) & hash[6])) + k[i] +\n        (w[i] = (i < 16) ? w[i] : (w[i - 16] + (rrot(w15, 7) ^ rrot(w15, 18) ^ (w15 >>> 3)) + w[i - 7] + (rrot(w2, 17) ^ rrot(w2, 19) ^ (w2 >>> 10))) | 0);\n      var t2 = (rrot(a, 2) ^ rrot(a, 13) ^ rrot(a, 22)) + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));\n      hash = [(t1 + t2) | 0].concat(hash);\n      hash[4] = (hash[4] + t1) | 0;\n      hash.length = 8;\n    }\n    for (i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;\n  }\n  for (i = 0; i < 8; i++) {\n    for (j = 3; j + 1; j--) {\n      var b = (hash[i] >> (j * 8)) & 255;\n      result += (b < 16 ? '0' : '') + b.toString(16);\n    }\n  }\n  return result;\n}\n\nasync function hashPin(pin, salt) {\n  const text = salt + ':' + pin;\n  if (window.crypto && window.crypto.subtle && typeof TextEncoder !== 'undefined') {\n    try {\n      const digest = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));\n      return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');\n    } catch (e) {}\n  }\n  return sha256Fallback(text);\n}\n\nfunction generateSaltHex() {\n  const bytes = new Uint8Array(16);\n  if (window.crypto && typeof window.crypto.getRandomValues === 'function') {\n    window.crypto.getRandomValues(bytes);\n  } else {\n    for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);\n  }\n  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');\n}\n\nfunction normalizeAnswer(answer) {\n  return String(answer || '').trim().replace(/\\s+/g, ' ').toLowerCase();\n}\nasync function hashAnswer(answer, salt) {\n  return hashPin(normalizeAnswer(answer), salt);\n}\nfunction isValidPin(v) { return /^\\d{4,6}$/.test(String(v || '')); }\nfunction normalizePin(p) {\n  if (p && typeof p === 'object') {\n    const rawLen = Number(p.pinLength || 0);\n    const pinLength = (Number.isInteger(rawLen) && rawLen >= 4 && rawLen <= 6) ? rawLen : 0;\n    const pinQuestion = typeof p.pinQuestion === 'string' ? p.pinQuestion.trim().slice(0, 160) : '';\n    const pinAnswerHash = typeof p.pinAnswerHash === 'string' ? p.pinAnswerHash : '';\n    const pinAnswerSalt = typeof p.pinAnswerSalt === 'string' ? p.pinAnswerSalt : '';\n    const hasQa = pinQuestion.length > 0 && /^[a-f0-9]{64}$/.test(pinAnswerHash) && /^[a-f0-9]{16,64}$/.test(pinAnswerSalt);\n    const hasPin = Boolean(p.pinEnabled && /^[a-f0-9]{64}$/.test(p.pinHash || '') && /^[a-f0-9]{16,64}$/.test(p.pinSalt || ''));\n    return {\n      pinEnabled: hasPin,\n      pinHash: hasPin ? p.pinHash : '',\n      pinSalt: hasPin ? p.pinSalt : '',\n      pinLength: hasPin ? pinLength : 0,\n      pinQuestion: hasQa ? pinQuestion : '',\n      pinAnswerHash: hasQa ? pinAnswerHash : '',\n      pinAnswerSalt: hasQa ? pinAnswerSalt : ''\n    };\n  }\n  return { pinEnabled: false, pinHash: '', pinSalt: '', pinLength: 0, pinQuestion: '', pinAnswerHash: '', pinAnswerSalt: '' };\n}\nfunction isQaConfigured(p) {\n  const n = normalizePin(p || data.pinLock);\n  return Boolean(n.pinQuestion && n.pinAnswerHash && n.pinAnswerSalt);\n}\nfunction isPinActive() { return Boolean(normalizePin(data.pinLock).pinEnabled); }\n\nfunction timingSafeEqual(a, b) {\n  if (a.length !== b.length) return false;\n  let diff = 0;\n  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);\n  return diff === 0;\n}\n\nfunction safePhoto(v) { return typeof v === 'string' && v.startsWith('data:image/') ? v : ''; }\nfunction normalizeProfile(p) {\n  if (p && typeof p === 'object') {\n    return {\n      name: String(p.name || '').trim().slice(0, 80),\n      contact: String(p.contact || '').trim().slice(0, 120),\n      photo: safePhoto(p.photo)\n    };\n  }\n  return { name: '', contact: '', photo: '' };\n}\nfunction getInitial(name) { const s = String(name || '').trim(); return s ? s.charAt(0).toUpperCase() : ''; }\nfunction round2(n) { return Math.round((Number(n) + Number.EPSILON) * 100) / 100; }\nfunction clampBalance(v) { return (!Number.isFinite(v) || v < 0) ? 0 : round2(Math.min(v, 1000000000000)); }\nfunction money(n) { return '৳' + Number(n || 0).toLocaleString('en-BD', { maximumFractionDigits: 2 }); }\nfunction esc(s) {\n  return String(s).replace(/[&<>\"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;', \"'\": '&#39;' }[c]));\n}\n\nfunction renderAvatarEl(el, photo, name, lg) {\n  const safe = safePhoto(photo);\n  const initial = getInitial(name);\n  if (safe) {\n    el.innerHTML = '<img src=\"' + esc(safe) + '\" alt=\"Profile\">' + (lg ? '<span class=\"avatar-cam\">Edit</span>' : '');\n  } else {\n    el.innerHTML = (initial ? esc(initial) : (lg ? USER_ICON_LG : USER_ICON_SVG)) + (lg ? '<span class=\"avatar-cam\">Edit</span>' : '');\n  }\n}\n\nfunction renderProfile() {\n  const p = normalizeProfile(data.profile);\n  renderAvatarEl($('profileBtn'), p.photo, p.name, false);\n  renderAvatarEl($('drawerAvatar'), p.photo, p.name, false);\n  $('signedInAs').textContent = p.name || 'Set your name';\n  $('signedInAs').style.fontWeight = p.name ? '700' : '600';\n  $('signedInAs').style.color = p.name ? (isDarkMode() ? '#eaf2ee' : '#17221d') : (isDarkMode() ? '#96ada3' : '#5c6d64');\n  $('drawerProfileName').textContent = p.name || 'My Profile';\n  $('drawerProfileContact').textContent = authSession ? authSession.email : (p.contact || 'Tap to edit profile');\n  renderCloudUI();\n  renderPinUI();\n}\n\nfunction renderCloudUI() {\n  const signedIn = Boolean(authSession && authSession.uid);\n  const online = isOnline();\n  $('cloudSignedOutBox').classList.toggle('hidden', signedIn);\n  $('cloudSignedInBox').classList.toggle('hidden', !signedIn);\n  if (!signedIn) {\n    $('cloudStatusBadge').textContent = 'Offline';\n  } else if (!online) {\n    $('cloudStatusBadge').textContent = pendingOps.length ? ('Offline (' + pendingOps.length + ')') : 'Offline';\n  } else if (!authSession.emailVerified) {\n    $('cloudStatusBadge').textContent = 'Verify email';\n  } else if (sessionBlocked) {\n    $('cloudStatusBadge').textContent = 'Other phone';\n  } else if (pendingOps.length) {\n    $('cloudStatusBadge').textContent = 'Syncing ' + pendingOps.length;\n  } else {\n    $('cloudStatusBadge').textContent = 'Synced';\n  }\n  if (signedIn) {\n    $('cloudEmailLabel').textContent = authSession.email || '';\n    $('cloudVerifyBox').classList.toggle('hidden', Boolean(authSession.emailVerified));\n    if (!online && pendingOps.length) {\n      $('cloudSyncMsg').textContent = 'Offline — ' + pendingOps.length + ' waiting to auto-sync';\n    } else if (pendingOps.length) {\n      $('cloudSyncMsg').textContent = pendingOps.length + ' waiting to sync';\n    }\n  }\n  $('firstWinsToggle').setAttribute('aria-checked', String(syncMeta.firstWinsMode));\n  $('firstWinsTrack').classList.toggle('on', Boolean(syncMeta.firstWinsMode));\n  $('firstWinsSub').textContent = syncMeta.firstWinsMode\n    ? 'Offline clash: keep whichever phone saves first'\n    : 'Offline clash: add both phones’ entries';\n}\n\nfunction renderQaUI() {\n  const qaOk = isQaConfigured(data.pinLock);\n  $('qaStatusBadge').textContent = qaOk ? 'Set' : 'Not set';\n  $('qaStatusBadge').style.color = qaOk ? (isDarkMode() ? '#34d399' : '#059669') : '';\n  $('qaOpenBtn').textContent = qaOk ? 'Update Recovery Q&A' : 'Set Recovery Q&A';\n  $('qaQuestionPreview').textContent = qaOk ? ('Q: ' + data.pinLock.pinQuestion) : '';\n  $('qaQuestionPreview').classList.toggle('hidden', !qaOk);\n}\n\nfunction renderPinScopeUI() {\n  const active = isPinActive();\n  $('pinScopeBox').classList.toggle('hidden', !active);\n  $('scopeAppToggle').setAttribute('aria-checked', String(pinScope.lockApp));\n  $('scopeAppTrack').classList.toggle('on', pinScope.lockApp);\n  $('scopeBalanceToggle').setAttribute('aria-checked', String(pinScope.lockBalance));\n  $('scopeBalanceTrack').classList.toggle('on', pinScope.lockBalance);\n  $('scopePausedNote').classList.toggle('hidden', pinScope.lockApp || pinScope.lockBalance);\n  $('openAddLockBadge').classList.toggle('hidden', !(active && pinScope.lockBalance));\n}\n\nfunction renderPinUI() {\n  const active = isPinActive();\n  $('pinStatusBadge').textContent = active ? 'ON' : 'OFF';\n  $('pinOpenSetBtn').classList.toggle('hidden', active);\n  $('pinManageRow').classList.toggle('hidden', !active);\n  renderPinScopeUI();\n  renderQaUI();\n}\n\nfunction renderPinDots() {\n  const cfg = normalizePin(data.pinLock);\n  const total = Math.min(6, Math.max(4, cfg.pinLength || 0, pinEntry.length));\n  let html = '';\n  let miniHtml = '';\n  for (let i = 0; i < total; i++) {\n    const filled = i < pinEntry.length ? ' filled' : '';\n    html += '<span class=\"pin-dot' + filled + '\"></span>';\n    miniHtml += '<span class=\"mini-pin-dot' + filled + '\"></span>';\n  }\n  $('pinDots').innerHTML = html;\n  $('miniPinDots').innerHTML = miniHtml;\n}\n\nfunction setLockView(view) {\n  $('lockKeypadView').classList.toggle('hidden', view !== 'keypad');\n  $('lockForgotView').classList.toggle('hidden', view !== 'forgot');\n  $('lockNewPinView').classList.toggle('hidden', view !== 'newPin');\n  if (view === 'forgot') {\n    const signedIn = Boolean(authSession && authSession.uid);\n    const qaOk = isQaConfigured(data.pinLock);\n    $('forgotQaSection').classList.toggle('hidden', !qaOk);\n    $('forgotQaQuestionText').textContent = qaOk ? data.pinLock.pinQuestion : '';\n    $('forgotQaAnswerInput').value = '';\n    $('forgotQaError').textContent = '';\n    $('forgotBackupWrap').classList.toggle('lock-divider', qaOk);\n    $('forgotCloudSection').classList.toggle('hidden', !signedIn);\n    $('forgotLocalSection').classList.toggle('hidden', signedIn);\n    $('forgotCloudDesc').textContent = qaOk\n      ? 'Or verify with your account password:'\n      : 'Enter your account password to create a new PIN or remove the lock on all synced phones.';\n    $('forgotLocalDesc').textContent = qaOk\n      ? 'Or clear the local PIN on this device (records stay safe):'\n      : 'No cloud account is linked. Resetting will clear the local PIN on this device while keeping your saved money records intact.';\n    $('forgotCloudEmail').textContent = signedIn ? (authSession.email || '') : '';\n    $('forgotPasswordInput').value = '';\n    $('forgotCloudError').textContent = '';\n  }\n  if (view === 'newPin') {\n    $('resetNewPinInput').value = '';\n    $('resetConfirmPinInput').value = '';\n    $('resetNewPinError').textContent = '';\n  }\n}\n\nfunction triggerPinShake() {\n  const el = pinPurpose === 'balance' ? $('miniPinDots') : $('pinDots');\n  el.classList.remove('shake');\n  void el.offsetWidth;\n  el.classList.add('shake');\n}\n\nfunction openBalancePinPopup() {\n  pinVerifySeq++;\n  if (pinClearTimer) { clearTimeout(pinClearTimer); pinClearTimer = null; }\n  pinPurpose = 'balance';\n  pinEntry = '';\n  $('miniPinMsg').textContent = 'Auto-opens on correct PIN';\n  $('miniPinMsg').classList.remove('err');\n  renderPinDots();\n  $('balancePinOverlay').classList.remove('hidden');\n}\n\nfunction closeBalancePinPopup() {\n  pinVerifySeq++;\n  if (pinClearTimer) { clearTimeout(pinClearTimer); pinClearTimer = null; }\n  pinPurpose = 'app';\n  pinEntry = '';\n  $('balancePinOverlay').classList.add('hidden');\n}\n\nfunction showLockOverlay(initialView) {\n  if (!isPinActive()) return;\n  closeBalancePinPopup();\n  pinPurpose = 'app';\n  const p = normalizeProfile(data.profile);\n  const badge = $('lockAvatarBadge');\n  if (p.photo) {\n    badge.innerHTML = '<img src=\"' + esc(p.photo) + '\" alt=\"Profile\">';\n  } else if (p.name) {\n    badge.textContent = getInitial(p.name);\n  } else {\n    badge.textContent = '🔒';\n  }\n  $('lockUserName').textContent = p.name || '';\n  $('lockUserName').classList.toggle('hidden', !p.name);\n  pinEntry = '';\n  $('pinUnlockError').textContent = 'Auto-unlocks on correct PIN';\n  isLocked = true;\n  renderPinDots();\n  setLockView(initialView || 'keypad');\n  $('pinLockOverlay').classList.remove('hidden');\n}\n\nfunction hideLockOverlay() {\n  isLocked = false;\n  setLockView('keypad');\n  unlockedThisSession = true;\n  pinPurpose = 'app';\n  pinEntry = '';\n  $('pinUnlockError').textContent = 'Auto-unlocks on correct PIN';\n  $('pinLockOverlay').classList.add('hidden');\n}\n\nfunction updateProfilePreviewAvatar() {\n  renderAvatarEl($('profileAvatarLg'), draftPhoto, $('profileName').value, true);\n  $('choosePhotoBtn').textContent = draftPhoto ? 'Change Photo' : 'Add Photo';\n  $('removePhotoBtn').classList.toggle('hidden', !draftPhoto);\n}\n\nfunction getDhakaNowParts() {\n  const now = new Date();\n  try {\n    const parts = new Intl.DateTimeFormat('en-CA', {\n      timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit',\n      hour: '2-digit', minute: '2-digit', hourCycle: 'h23'\n    }).formatToParts(now);\n    const get = t => (parts.find(p => p.type === t) || {}).value || '';\n    const hour = get('hour') === '24' ? '00' : get('hour');\n    return { date: get('year') + '-' + get('month') + '-' + get('day'), time: hour + ':' + get('minute') };\n  } catch (e) {\n    const pad = v => String(v).padStart(2, '0');\n    return { date: now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate()), time: pad(now.getHours()) + ':' + pad(now.getMinutes()) };\n  }\n}\n\nfunction setDefaultDateTime(prefix) {\n  const now = getDhakaNowParts();\n  $(prefix + 'Date').value = now.date;\n  $(prefix + 'Time').value = now.time;\n}\n\nfunction timestamp(customDate, customTime) {\n  const fallback = getDhakaNowParts();\n  const dateStr = customDate && /^\\d{4}-\\d{2}-\\d{2}$/.test(customDate) ? customDate : fallback.date;\n  const timeStr = customTime && /^\\d{2}:\\d{2}$/.test(customTime) ? customTime : fallback.time;\n  const dp = dateStr.split('-').map(Number);\n  const tp = timeStr.split(':').map(Number);\n  return new Date(Date.UTC(dp[0], dp[1] - 1, dp[2], tp[0], tp[1])).toLocaleString('en-GB', {\n    timeZone: 'UTC', day: '2-digit', month: 'short', year: 'numeric',\n    hour: '2-digit', minute: '2-digit', hour12: true\n  });\n}\n\nfunction isValidStore(v) { return v && Array.isArray(v.history) && Number.isFinite(Number(v.balance)); }\n\nfunction readAuth() {\n  try {\n    const raw = localStorage.getItem(AUTH_KEY);\n    if (raw) {\n      const parsed = JSON.parse(raw);\n      if (parsed && parsed.uid && parsed.refreshToken) authSession = parsed;\n    }\n  } catch (e) {}\n}\nfunction saveAuth() {\n  try {\n    if (authSession) localStorage.setItem(AUTH_KEY, JSON.stringify(authSession));\n    else localStorage.removeItem(AUTH_KEY);\n  } catch (e) {}\n}\n\nfunction readLocal() {\n  try {\n    if (hasBridge && typeof window.AndroidBridge.loadData === 'function') {\n      const raw = window.AndroidBridge.loadData();\n      if (raw) {\n        const parsed = JSON.parse(raw);\n        if (isValidStore(parsed)) {\n          data = {\n            balance: round2(parsed.balance), income: round2(parsed.income || 0), spent: round2(parsed.spent || 0),\n            history: parsed.history, profile: normalizeProfile(parsed.profile), pinLock: normalizePin(parsed.pinLock)\n          };\n          return;\n        }\n      }\n    }\n    const localRaw = localStorage.getItem(STORAGE_KEY);\n    if (localRaw) {\n      const parsed = JSON.parse(localRaw);\n      if (isValidStore(parsed)) {\n        data = {\n          balance: round2(parsed.balance), income: round2(parsed.income || 0), spent: round2(parsed.spent || 0),\n          history: parsed.history, profile: normalizeProfile(parsed.profile), pinLock: normalizePin(parsed.pinLock)\n        };\n      }\n    }\n  } catch (e) {}\n}\n\nfunction notify(msg) {\n  if (hasBridge && typeof window.AndroidBridge.showToast === 'function') {\n    window.AndroidBridge.showToast(msg);\n  } else {\n    alert(msg);\n  }\n}\n\nfunction persist() {\n  const payload = JSON.stringify(data);\n  try { localStorage.setItem(STORAGE_KEY, payload); } catch (e) {}\n  if (hasBridge && typeof window.AndroidBridge.saveData === 'function') {\n    try {\n      const ok = window.AndroidBridge.saveData(payload);\n      if (!ok) notify('Could not save data. Free up device storage.');\n    } catch (e) { notify('Could not save data. Free up device storage.'); }\n  }\n  render();\n}\n\nfunction render() {\n  $('balance').textContent = money(data.balance);\n  $('income').textContent = money(data.income);\n  $('spent').textContent = money(data.spent);\n  const list = data.history.filter(x => filter === 'All' || (filter === 'Added' ? x.mode === 'add' : x.mode === 'expense'));\n  $('transactions').innerHTML = list.length\n    ? list.map(x => {\n        const dotColor = x.mode === 'add' ? '#10b981' : (CATEGORY_COLORS[x.category] || '#06b6d4');\n        return '<article class=\"tx\">' +\n          '<div class=\"txhead\"><span class=\"tx-title\"><span class=\"cat-dot\" style=\"background:' + dotColor + '\"></span><span class=\"label\">' + esc(x.mode === 'add' ? 'Money Added' : x.category) + '</span></span>' +\n          '<span class=\"' + (x.mode === 'add' ? 'plus' : 'minus') + '\">' + (x.mode === 'add' ? '+' : '−') + ' ' + money(x.amount) + '</span></div>' +\n          (x.note ? '<div class=\"note\">' + esc(x.note) + '</div>' : '') +\n          '<div class=\"date\">◷ ' + esc(x.date) + '</div></article>';\n      }).join('')\n    : '<div class=\"empty\">No transactions yet.</div>';\n  renderProfile();\n}\n\nfunction page(which) {\n  currentPage = which;\n  $('home').classList.toggle('hidden', which !== 'home');\n  $('historyPage').classList.toggle('hidden', which !== 'history');\n  $('homeNav').classList.toggle('active', which === 'home');\n  $('historyNav').classList.toggle('active', which === 'history');\n  window.scrollTo(0, 0);\n}\n\nfunction setFilterButtons() {\n  document.querySelectorAll('[data-filter]').forEach(b => b.classList.toggle('active', b.dataset.filter === filter));\n  render();\n}\n\n// --- Firebase REST Auth + Firestore Helpers ---\nasync function ensureIdToken() {\n  if (!authSession) return null;\n  if (authSession.idToken && authSession.expiresAt > Date.now() + 60000) return authSession.idToken;\n  const res = await fetch('https://securetoken.googleapis.com/v1/token?key=' + FIREBASE_API_KEY, {\n    method: 'POST',\n    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },\n    body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(authSession.refreshToken)\n  });\n  const json = await res.json();\n  if (!res.ok || !json.id_token) throw new Error('Session expired. Please sign in again.');\n  authSession.idToken = json.id_token;\n  authSession.refreshToken = json.refresh_token || authSession.refreshToken;\n  authSession.expiresAt = Date.now() + (Number(json.expires_in || 3600) * 1000);\n  saveAuth();\n  return authSession.idToken;\n}\n\nasync function lookupAccountStatus() {\n  const token = await ensureIdToken();\n  if (!token) return;\n  const res = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + FIREBASE_API_KEY, {\n    method: 'POST',\n    headers: { 'Content-Type': 'application/json' },\n    body: JSON.stringify({ idToken: token })\n  });\n  const json = await res.json();\n  const u = json && json.users && json.users[0];\n  if (u) {\n    authSession.emailVerified = Boolean(u.emailVerified);\n    saveAuth();\n    renderCloudUI();\n  }\n}\n\nasync function authRequest(endpoint, email, password) {\n  const res = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:' + endpoint + '?key=' + FIREBASE_API_KEY, {\n    method: 'POST',\n    headers: { 'Content-Type': 'application/json' },\n    body: JSON.stringify({ email, password, returnSecureToken: true })\n  });\n  const json = await res.json();\n  if (!res.ok) {\n    const code = (json && json.error && json.error.message) || 'AUTH_ERROR';\n    throw new Error(code);\n  }\n  authSession = {\n    uid: json.localId,\n    email: json.email || email,\n    idToken: json.idToken,\n    refreshToken: json.refreshToken,\n    expiresAt: Date.now() + (Number(json.expiresIn || 3600) * 1000),\n    emailVerified: false\n  };\n  saveAuth();\n  await lookupAccountStatus();\n}\n\nfunction makeTxId() {\n  return 'tx_' + Date.now() + '_' + Math.random().toString(36).slice(2, 10);\n}\n\nfunction numField(n) { return { doubleValue: Number(n) }; }\nfunction strField(s) { return { stringValue: String(s || '') }; }\nfunction boolField(b) { return { booleanValue: Boolean(b) }; }\n\nfunction readFirestoreNum(f) { return f ? Number(f.doubleValue !== undefined ? f.doubleValue : (f.integerValue || 0)) : 0; }\nfunction readFirestoreStr(f) { return f && f.stringValue !== undefined ? String(f.stringValue) : ''; }\n\nasync function commitWrites(writes) {\n  const token = await ensureIdToken();\n  const res = await fetch(FIRESTORE_BASE + ':commit', {\n    method: 'POST',\n    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },\n    body: JSON.stringify({ writes })\n  });\n  if (!res.ok) {\n    const txt = await res.text();\n    throw new Error('Cloud sync failed: ' + res.status + ' ' + txt.slice(0, 120));\n  }\n}\n\nasync function commitWritesWithStatus(writes) {\n  const token = await ensureIdToken();\n  const res = await fetch(FIRESTORE_BASE + ':commit', {\n    method: 'POST',\n    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },\n    body: JSON.stringify({ writes })\n  });\n  if (!res.ok) {\n    const txt = await res.text();\n    const err = new Error('Cloud sync failed: ' + res.status + ' ' + txt.slice(0, 120));\n    err.status = res.status;\n    throw err;\n  }\n}\n\nasync function createInitialCloudAccount() {\n  const uid = authSession.uid;\n  const p = normalizeProfile(data.profile);\n  const pin = normalizePin(data.pinLock);\n  const writes = [{\n    update: {\n      name: FIRESTORE_DOC_PREFIX + 'users/' + uid,\n      fields: {\n        ownerId: strField(uid),\n        name: strField(p.name),\n        contact: strField(p.contact || authSession.email),\n        balance: numField(clampBalance(data.balance)),\n        income: numField(clampBalance(data.income)),\n        spent: numField(clampBalance(data.spent)),\n        pinEnabled: boolField(pin.pinEnabled),\n        pinHash: strField(pin.pinHash),\n        pinSalt: strField(pin.pinSalt),\n        pinLength: { integerValue: String(pin.pinEnabled ? (pin.pinLength || 0) : 0) },\n        pinQuestion: strField(pin.pinQuestion || ''),\n        pinAnswerHash: strField(pin.pinAnswerHash || ''),\n        pinAnswerSalt: strField(pin.pinAnswerSalt || ''),\n        activeDeviceId: strField(deviceId),\n        activeDeviceLabel: strField(DEVICE_LABEL),\n        activeSessionAt: { integerValue: String(Math.floor(Date.now())) },\n        syncVersion: { integerValue: '0' },\n        lastTxDeviceId: strField(''),\n        lastTxClientMs: { integerValue: '0' }\n      }\n    },\n    currentDocument: { exists: false },\n    updateTransforms: [\n      { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },\n      { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }\n    ]\n  }];\n  const localValid = data.history.slice(0, 100).filter(x => {\n    const amt = round2(Number(x.amount));\n    if (!Number.isFinite(amt) || amt < 0.01 || amt > 1000000000) return false;\n    if (x.mode === 'expense' && !String(x.category || '').trim()) return false;\n    return Boolean(x.date);\n  });\n  for (const tx of localValid.reverse()) {\n    const mode = tx.mode === 'add' ? 'add' : 'expense';\n    writes.push({\n      update: {\n        name: FIRESTORE_DOC_PREFIX + 'users/' + uid + '/transactions/' + makeTxId(),\n        fields: {\n          ownerId: strField(uid),\n          mode: strField(mode),\n          amount: numField(round2(tx.amount)),\n          category: strField(mode === 'expense' ? String(tx.category).slice(0, 60) : ''),\n          note: strField(String(tx.note || '').slice(0, 500)),\n          dateLabel: strField(String(tx.date || '').slice(0, 60))\n        }\n      },\n      updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }]\n    });\n  }\n  await commitWritesWithStatus(writes);\n  syncMeta.syncVersion = 0;\n  saveSyncMeta();\n  pendingOps = [];\n  savePendingOps();\n}\n\nasync function claimSessionOnCloud() {\n  if (!authSession || !authSession.emailVerified || !isOnline()) return;\n  const uid = authSession.uid;\n  await commitWritesWithStatus([{\n    update: {\n      name: FIRESTORE_DOC_PREFIX + 'users/' + uid,\n      fields: {\n        ownerId: strField(uid),\n        activeDeviceId: strField(deviceId),\n        activeDeviceLabel: strField(DEVICE_LABEL),\n        activeSessionAt: { integerValue: String(Math.floor(Date.now())) }\n      }\n    },\n    updateMask: { fieldPaths: ['activeDeviceId', 'activeDeviceLabel', 'activeSessionAt'] },\n    updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }]\n  }]);\n}\n\nasync function releaseSessionOnCloud() {\n  if (!authSession || !authSession.emailVerified || !isOnline() || sessionBlocked) return;\n  try {\n    const uid = authSession.uid;\n    await commitWritesWithStatus([{\n      update: {\n        name: FIRESTORE_DOC_PREFIX + 'users/' + uid,\n        fields: {\n          ownerId: strField(uid),\n          activeDeviceId: strField(''),\n          activeDeviceLabel: strField(''),\n          activeSessionAt: { integerValue: '0' }\n        }\n      },\n      updateMask: { fieldPaths: ['activeDeviceId', 'activeDeviceLabel', 'activeSessionAt'] },\n      updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }]\n    }]);\n  } catch (e) {}\n}\n\nasync function flushPendingQueue(manualTrigger) {\n  if (!authSession || !authSession.emailVerified) return;\n  if (!isOnline()) {\n    if (manualTrigger) notify('Offline — saved entries will auto-sync when online.');\n    return;\n  }\n  if (sessionBlocked || flushInFlight) return;\n  if (!pendingOps.length) return;\n  flushInFlight = true;\n  renderCloudUI();\n\n  let syncedCount = 0;\n  let conflictDropped = 0;\n  let insufficientDropped = 0;\n\n  try {\n    const token = await ensureIdToken();\n    const uid = authSession.uid;\n\n    while (pendingOps.length > 0 && isOnline() && !sessionBlocked) {\n      const op = pendingOps[0];\n      let committed = false;\n\n      for (let attempt = 0; attempt < 3; attempt++) {\n        const userRes = await fetch(FIRESTORE_BASE + '/users/' + uid, {\n          headers: { Authorization: 'Bearer ' + token }\n        });\n        if (!userRes.ok) throw new Error('Could not read cloud state');\n        const userDoc = await userRes.json();\n        const f = userDoc.fields || {};\n        const updateTime = userDoc.updateTime;\n\n        const activeDev = readFirestoreStr(f.activeDeviceId);\n        if (activeDev && activeDev !== deviceId) {\n          setSessionBlockedState(true, readFirestoreStr(f.activeDeviceLabel));\n          return { syncedCount, conflictDropped, insufficientDropped, blocked: true };\n        }\n\n        const cloudVersion = Math.max(0, Math.floor(readFirestoreNum(f.syncVersion)));\n        const cloudLastDev = readFirestoreStr(f.lastTxDeviceId);\n\n        // Exact-once idempotency check\n        const txCheck = await fetch(FIRESTORE_BASE + '/users/' + uid + '/transactions/' + op.id, {\n          headers: { Authorization: 'Bearer ' + token }\n        });\n        if (txCheck.ok) {\n          syncMeta.syncVersion = cloudVersion;\n          saveSyncMeta();\n          pendingOps.shift();\n          savePendingOps();\n          committed = true;\n          break;\n        }\n\n        // First-Entry-Wins check\n        if (syncMeta.firstWinsMode && cloudVersion !== op.baseVersion && cloudLastDev !== deviceId) {\n          syncMeta.syncVersion = cloudVersion;\n          saveSyncMeta();\n          const staleBase = op.baseVersion;\n          const beforeLen = pendingOps.length;\n          pendingOps = pendingOps.filter(item => item.baseVersion !== staleBase);\n          conflictDropped += (beforeLen - pendingOps.length);\n          savePendingOps();\n          committed = true;\n          break;\n        }\n\n        const curBalance = clampBalance(readFirestoreNum(f.balance));\n        const curIncome = clampBalance(readFirestoreNum(f.income));\n        const curSpent = clampBalance(readFirestoreNum(f.spent));\n        let nextBalance = curBalance;\n        let nextIncome = curIncome;\n        let nextSpent = curSpent;\n        if (op.mode === 'add') {\n          nextBalance = clampBalance(round2(curBalance + op.amount));\n          nextIncome = clampBalance(round2(curIncome + op.amount));\n        } else {\n          if (op.amount > curBalance) {\n            syncMeta.syncVersion = cloudVersion;\n            saveSyncMeta();\n            pendingOps.shift();\n            savePendingOps();\n            insufficientDropped++;\n            committed = true;\n            break;\n          }\n          nextBalance = clampBalance(round2(curBalance - op.amount));\n          nextSpent = clampBalance(round2(curSpent + op.amount));\n        }\n\n        const nextVersion = cloudVersion + 1;\n        const userWrite = {\n          update: {\n            name: FIRESTORE_DOC_PREFIX + 'users/' + uid,\n            fields: {\n              ownerId: strField(uid),\n              balance: numField(nextBalance),\n              income: numField(nextIncome),\n              spent: numField(nextSpent),\n              syncVersion: { integerValue: String(nextVersion) },\n              lastTxDeviceId: strField(deviceId),\n              lastTxClientMs: { integerValue: String(Math.floor(op.clientCreatedAtMs || Date.now())) }\n            }\n          },\n          updateMask: { fieldPaths: ['balance', 'income', 'spent', 'syncVersion', 'lastTxDeviceId', 'lastTxClientMs'] },\n          updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }]\n        };\n        if (updateTime) {\n          userWrite.currentDocument = { updateTime: updateTime };\n        }\n        const txWrite = {\n          update: {\n            name: FIRESTORE_DOC_PREFIX + 'users/' + uid + '/transactions/' + op.id,\n            fields: {\n              ownerId: strField(uid),\n              mode: strField(op.mode),\n              amount: numField(round2(op.amount)),\n              category: strField(op.mode === 'expense' ? String(op.category || '').slice(0, 60) : ''),\n              note: strField(String(op.note || '').slice(0, 500)),\n              dateLabel: strField(String(op.dateLabel || '').slice(0, 60))\n            }\n          },\n          currentDocument: { exists: false },\n          updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }]\n        };\n\n        try {\n          await commitWritesWithStatus([userWrite, txWrite]);\n          const oldBase = op.baseVersion;\n          syncMeta.syncVersion = nextVersion;\n          saveSyncMeta();\n          pendingOps = pendingOps.slice(1).map(item =>\n            item.baseVersion === oldBase ? Object.assign({}, item, { baseVersion: nextVersion }) : item\n          );\n          savePendingOps();\n          syncedCount++;\n          committed = true;\n          break;\n        } catch (err) {\n          if ((err.status === 400 || err.status === 409 || err.status === 412) && attempt < 2) {\n            continue;\n          }\n          throw err;\n        }\n      }\n      if (!committed) break;\n    }\n\n    if (conflictDropped > 0) {\n      notify('Another phone saved first — kept the first entry.');\n    } else if (insufficientDropped > 0) {\n      notify('Skipped an offline expense exceeding synced balance.');\n    } else if (syncedCount > 0 && manualTrigger) {\n      notify('Synced ' + syncedCount + ' offline ' + (syncedCount === 1 ? 'entry.' : 'entries.'));\n    }\n    return { syncedCount, conflictDropped, insufficientDropped, blocked: sessionBlocked };\n  } catch (err) {\n    if (manualTrigger) notify('Could not sync yet — will retry when online.');\n    return { syncedCount, conflictDropped, insufficientDropped, error: true, blocked: sessionBlocked };\n  } finally {\n    flushInFlight = false;\n    renderCloudUI();\n  }\n}\n\nasync function syncFromCloud() {\n  if (!authSession) return;\n  if (!isOnline()) {\n    $('cloudSyncMsg').textContent = pendingOps.length ? ('Offline — ' + pendingOps.length + ' waiting to auto-sync') : 'Offline cache active';\n    renderCloudUI();\n    return;\n  }\n  $('cloudError').textContent = '';\n  $('cloudSyncMsg').textContent = 'Syncing...';\n  try {\n    const token = await ensureIdToken();\n    const uid = authSession.uid;\n    const userRes = await fetch(FIRESTORE_BASE + '/users/' + uid, {\n      headers: { Authorization: 'Bearer ' + token }\n    });\n    if (userRes.status === 404) {\n      if (!authSession.emailVerified) {\n        $('cloudSyncMsg').textContent = 'Verify email to create cloud backup.';\n        return;\n      }\n      await createInitialCloudAccount();\n      setSessionBlockedState(false, '');\n      $('cloudSyncMsg').textContent = 'Synced live to cloud';\n      render();\n      return;\n    }\n    if (!userRes.ok) throw new Error('Could not load cloud profile (' + userRes.status + ')');\n    const userDoc = await userRes.json();\n    const f = userDoc.fields || {};\n\n    const activeDev = readFirestoreStr(f.activeDeviceId);\n    const activeLabel = readFirestoreStr(f.activeDeviceLabel);\n    if (activeDev && activeDev !== deviceId) {\n      setSessionBlockedState(true, activeLabel || 'another phone');\n      renderCloudUI();\n      return;\n    }\n    setSessionBlockedState(false, '');\n    if (!activeDev && authSession.emailVerified) {\n      try { await claimSessionOnCloud(); } catch (e) {}\n    }\n\n    syncMeta.syncVersion = Math.max(0, Math.floor(readFirestoreNum(f.syncVersion)));\n    saveSyncMeta();\n\n    // Flush any queued offline entries before pulling final snapshot\n    if (pendingOps.length > 0 && authSession.emailVerified) {\n      await flushPendingQueue(false);\n    }\n\n    const latestUserRes = pendingOps.length === 0 ? await fetch(FIRESTORE_BASE + '/users/' + uid, {\n      headers: { Authorization: 'Bearer ' + token }\n    }) : null;\n    const effF = (latestUserRes && latestUserRes.ok) ? ((await latestUserRes.json()).fields || f) : f;\n    syncMeta.syncVersion = Math.max(0, Math.floor(readFirestoreNum(effF.syncVersion)));\n    saveSyncMeta();\n\n    const remotePin = normalizePin({\n      pinEnabled: Boolean(effF.pinEnabled && effF.pinEnabled.booleanValue),\n      pinHash: readFirestoreStr(effF.pinHash),\n      pinSalt: readFirestoreStr(effF.pinSalt),\n      pinLength: readFirestoreNum(effF.pinLength),\n      pinQuestion: readFirestoreStr(effF.pinQuestion),\n      pinAnswerHash: readFirestoreStr(effF.pinAnswerHash),\n      pinAnswerSalt: readFirestoreStr(effF.pinAnswerSalt)\n    });\n    const localPhoto = safePhoto(data.profile && data.profile.photo);\n\n    const qRes = await fetch(FIRESTORE_BASE + '/users/' + uid + ':runQuery', {\n      method: 'POST',\n      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },\n      body: JSON.stringify({\n        structuredQuery: {\n          from: [{ collectionId: 'transactions' }],\n          where: { fieldFilter: { field: { fieldPath: 'ownerId' }, op: 'EQUAL', value: { stringValue: uid } } },\n          limit: 200\n        }\n      })\n    });\n    if (!qRes.ok) throw new Error('Could not load transactions (' + qRes.status + ')');\n    const qRows = await qRes.json();\n    const items = [];\n    for (const row of qRows) {\n      if (!row.document || !row.document.fields) continue;\n      const parts = String(row.document.name || '').split('/');\n      const docId = parts[parts.length - 1] || '';\n      const tf = row.document.fields;\n      const tsStr = tf.createdAt && tf.createdAt.timestampValue ? tf.createdAt.timestampValue : '';\n      items.push({\n        id: docId,\n        mode: readFirestoreStr(tf.mode) === 'add' ? 'add' : 'expense',\n        amount: round2(readFirestoreNum(tf.amount)),\n        category: readFirestoreStr(tf.category) || undefined,\n        note: readFirestoreStr(tf.note),\n        date: readFirestoreStr(tf.dateLabel),\n        createdAtMs: tsStr ? Date.parse(tsStr) : 0\n      });\n    }\n    items.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));\n\n    cloudBase = {\n      balance: round2(readFirestoreNum(effF.balance)),\n      income: round2(readFirestoreNum(effF.income)),\n      spent: round2(readFirestoreNum(effF.spent)),\n      history: items\n    };\n    const merged = applyPendingOverlay(cloudBase);\n    data = {\n      balance: merged.balance,\n      income: merged.income,\n      spent: merged.spent,\n      history: merged.history,\n      profile: { name: readFirestoreStr(effF.name), contact: readFirestoreStr(effF.contact), photo: localPhoto },\n      pinLock: remotePin\n    };\n    persist();\n    $('cloudSyncMsg').textContent = pendingOps.length ? (pendingOps.length + ' waiting to sync') : 'Synced live to cloud';\n    renderCloudUI();\n    if (isPinActive() && pinScope.lockApp && !unlockedThisSession) showLockOverlay();\n  } catch (err) {\n    $('cloudSyncMsg').textContent = pendingOps.length ? ('Offline — ' + pendingOps.length + ' waiting to auto-sync') : 'Offline cache active';\n    $('cloudError').textContent = String(err.message || 'Sync failed.');\n    renderCloudUI();\n  }\n}\n\nasync function pushProfileToCloud(name, contact) {\n  if (!authSession || !authSession.emailVerified) return;\n  const uid = authSession.uid;\n  await commitWrites([{\n    update: {\n      name: FIRESTORE_DOC_PREFIX + 'users/' + uid,\n      fields: { ownerId: strField(uid), name: strField(name), contact: strField(contact) }\n    },\n    updateMask: { fieldPaths: ['name', 'contact'] },\n    updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }]\n  }]);\n}\n\nasync function pushPinToCloud(pinCfg) {\n  if (!authSession || !authSession.emailVerified) return;\n  const uid = authSession.uid;\n  await commitWrites([{\n    update: {\n      name: FIRESTORE_DOC_PREFIX + 'users/' + uid,\n      fields: {\n        ownerId: strField(uid),\n        pinEnabled: boolField(pinCfg.pinEnabled),\n        pinHash: strField(pinCfg.pinHash),\n        pinSalt: strField(pinCfg.pinSalt),\n        pinLength: { integerValue: String(pinCfg.pinEnabled ? (pinCfg.pinLength || 0) : 0) }\n      }\n    },\n    updateMask: { fieldPaths: ['pinEnabled', 'pinHash', 'pinSalt', 'pinLength'] },\n    updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }]\n  }]);\n}\n\nasync function pushQaToCloud(question, answerHash, answerSalt) {\n  if (!authSession || !authSession.emailVerified) return;\n  const uid = authSession.uid;\n  await commitWrites([{\n    update: {\n      name: FIRESTORE_DOC_PREFIX + 'users/' + uid,\n      fields: {\n        ownerId: strField(uid),\n        pinQuestion: strField(question),\n        pinAnswerHash: strField(answerHash),\n        pinAnswerSalt: strField(answerSalt)\n      }\n    },\n    updateMask: { fieldPaths: ['pinQuestion', 'pinAnswerHash', 'pinAnswerSalt'] },\n    updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }]\n  }]);\n}\n\n// --- Backup & Android bridge hooks ---\nwindow.onBackupImported = function(jsonText) {\n  if (!jsonText) return;\n  try {\n    const parsed = JSON.parse(jsonText);\n    const restored = parsed && parsed.data ? parsed.data : parsed;\n    if (!isValidStore(restored)) throw new Error('Invalid');\n    if (!confirm('Replace current data with the backup data?')) return;\n    data = {\n      balance: round2(restored.balance || 0), income: round2(restored.income || 0),\n      spent: round2(restored.spent || 0), history: restored.history,\n      profile: normalizeProfile(data.profile), pinLock: normalizePin(data.pinLock)\n    };\n    persist();\n    notify('Backup restored successfully.');\n  } catch (err) {\n    notify('The backup file is invalid.');\n  }\n};\n\nwindow.onAndroidBack = function() {\n  if (sessionBlocked && isOnline()) return true;\n  if (isLocked) {\n    if (!$('lockForgotView').classList.contains('hidden') || !$('lockNewPinView').classList.contains('hidden')) {\n      setLockView('keypad');\n    }\n    return true;\n  }\n  if (!$('balancePinOverlay').classList.contains('hidden')) { closeBalancePinPopup(); return true; }\n  if (!$('profileOverlay').classList.contains('hidden')) { $('profileOverlay').classList.add('hidden'); return true; }\n  if (!$('menuOverlay').classList.contains('hidden')) { $('menuOverlay').classList.add('hidden'); return true; }\n  if (!$('addPanel').classList.contains('hidden')) { $('addPanel').classList.add('hidden'); return true; }\n  if (currentPage !== 'home') { page('home'); return true; }\n  return false;\n};\n\nwindow.onProfilePhotoSelected = function(dataUrl) {\n  const safe = safePhoto(dataUrl);\n  if (!safe) { notify('Could not load image.'); return; }\n  draftPhoto = safe;\n  updateProfilePreviewAvatar();\n};\n\nfunction requestProfilePhoto() {\n  if (hasBridge && typeof window.AndroidBridge.pickProfilePhoto === 'function') {\n    window.AndroidBridge.pickProfilePhoto();\n    return;\n  }\n  $('profilePhotoFile').click();\n}\n\nfunction resetPinForm(mode) {\n  pinMode = mode;\n  $('pinFormError').textContent = '';\n  $('pinCurrentInput').value = '';\n  $('pinNewInput').value = '';\n  $('pinConfirmInput').value = '';\n  $('pinIdleBox').classList.toggle('hidden', mode !== 'idle');\n  $('pinFormBox').classList.toggle('hidden', mode === 'idle');\n  $('pinCurrentInput').classList.toggle('hidden', !(mode === 'change' || mode === 'disable'));\n  $('pinNewInput').classList.toggle('hidden', mode === 'disable');\n  $('pinConfirmInput').classList.toggle('hidden', mode === 'disable');\n  $('pinSaveBtn').textContent = mode === 'disable' ? 'Disable PIN' : 'Save PIN';\n  $('pinSaveBtn').className = 'btn-sm ' + (mode === 'disable' ? 'red-fill' : 'green');\n  $('pinProfileForgotBtn').classList.toggle('hidden', !(mode === 'change' || mode === 'disable'));\n}\n\nfunction resetQaForm(open) {\n  $('qaFormError').textContent = '';\n  $('qaQuestionInput').value = open ? (data.pinLock && data.pinLock.pinQuestion ? data.pinLock.pinQuestion : '') : '';\n  $('qaAnswerInput').value = '';\n  $('qaIdleBox').classList.toggle('hidden', Boolean(open));\n  $('qaFormBox').classList.toggle('hidden', !open);\n}\n\nfunction openProfileModal() {\n  const p = normalizeProfile(data.profile);\n  $('menuOverlay').classList.add('hidden');\n  $('profileName').value = p.name;\n  $('profileContact').value = p.contact;\n  $('authError').textContent = '';\n  $('cloudError').textContent = '';\n  draftPhoto = p.photo || '';\n  updateProfilePreviewAvatar();\n  resetPinForm('idle');\n  resetQaForm(false);\n  renderCloudUI();\n  renderPinUI();\n  $('profileOverlay').classList.remove('hidden');\n}\n\n// --- Event Wiring ---\n$('profileBtn').onclick = openProfileModal;\n$('signedInAs').onclick = openProfileModal;\n$('drawerProfileBtn').onclick = openProfileModal;\n$('profileAvatarLg').onclick = requestProfilePhoto;\n$('choosePhotoBtn').onclick = requestProfilePhoto;\n$('removePhotoBtn').onclick = () => { draftPhoto = ''; updateProfilePreviewAvatar(); };\n$('profilePhotoFile').onchange = e => {\n  const file = e.target.files && e.target.files[0];\n  if (!file) return;\n  const reader = new FileReader();\n  reader.onload = () => {\n    const img = new Image();\n    img.onload = () => {\n      const size = 256, canvas = document.createElement('canvas');\n      canvas.width = size; canvas.height = size;\n      const ctx = canvas.getContext('2d');\n      if (!ctx) return;\n      const side = Math.min(img.width, img.height);\n      ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);\n      draftPhoto = canvas.toDataURL('image/jpeg', 0.82);\n      updateProfilePreviewAvatar();\n    };\n    img.src = String(reader.result || '');\n  };\n  reader.readAsDataURL(file);\n  e.target.value = '';\n};\n$('closeProfile').onclick = () => $('profileOverlay').classList.add('hidden');\n$('profileOverlay').onclick = e => { if (e.target === $('profileOverlay')) $('profileOverlay').classList.add('hidden'); };\n$('profileName').oninput = updateProfilePreviewAvatar;\n$('saveProfile').onclick = async () => {\n  data.profile = normalizeProfile({ name: $('profileName').value, contact: $('profileContact').value, photo: draftPhoto });\n  persist();\n  if (authSession && authSession.emailVerified) {\n    try { await pushProfileToCloud(data.profile.name, data.profile.contact); } catch (e) {}\n  }\n  $('profileOverlay').classList.add('hidden');\n  notify('Profile saved.');\n};\n\n$('authSignInBtn').onclick = async () => {\n  const email = $('authEmail').value.trim(), pass = $('authPassword').value;\n  $('authError').textContent = '';\n  if (!email || !pass) { $('authError').textContent = 'Enter email and password.'; return; }\n  try {\n    await authRequest('signInWithPassword', email, pass);\n    $('authPassword').value = '';\n    renderCloudUI();\n    await syncFromCloud();\n    notify('Signed in.');\n  } catch (err) {\n    $('authError').textContent = String(err.message || 'Sign in failed.');\n  }\n};\n\n$('authSignUpBtn').onclick = async () => {\n  const email = $('authEmail').value.trim(), pass = $('authPassword').value;\n  $('authError').textContent = '';\n  if (!email || pass.length < 6) { $('authError').textContent = 'Enter email and 6+ char password.'; return; }\n  try {\n    await authRequest('signUp', email, pass);\n    const token = await ensureIdToken();\n    await fetch('https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=' + FIREBASE_API_KEY, {\n      method: 'POST', headers: { 'Content-Type': 'application/json' },\n      body: JSON.stringify({ requestType: 'VERIFY_EMAIL', idToken: token })\n    });\n    $('authPassword').value = '';\n    renderCloudUI();\n    notify('Account created! Check email to verify.');\n  } catch (err) {\n    $('authError').textContent = String(err.message || 'Could not create account.');\n  }\n};\n\n$('sendVerifyBtn').onclick = async () => {\n  try {\n    const token = await ensureIdToken();\n    await fetch('https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=' + FIREBASE_API_KEY, {\n      method: 'POST', headers: { 'Content-Type': 'application/json' },\n      body: JSON.stringify({ requestType: 'VERIFY_EMAIL', idToken: token })\n    });\n    notify('Verification email sent.');\n  } catch (e) { $('cloudError').textContent = 'Could not send email.'; }\n};\n\n$('checkVerifyBtn').onclick = async () => {\n  try {\n    await lookupAccountStatus();\n    if (authSession && authSession.emailVerified) {\n      await syncFromCloud();\n      notify('Email verified & synced!');\n    } else {\n      $('cloudError').textContent = 'Not verified yet. Open the link in your email.';\n    }\n  } catch (e) { $('cloudError').textContent = 'Could not check status.'; }\n};\n\n$('firstWinsToggle').onclick = () => {\n  syncMeta.firstWinsMode = !syncMeta.firstWinsMode;\n  saveSyncMeta();\n  renderCloudUI();\n};\n$('syncNowBtn').onclick = () => { syncFromCloud(); };\nasync function performSignOut() {\n  await releaseSessionOnCloud();\n  authSession = null;\n  saveAuth();\n  setSessionBlockedState(false, '');\n  unlockedThisSession = false;\n  hideLockOverlay();\n  renderProfile();\n  notify('Signed out. Offline mode active.');\n}\n$('authSignOutBtn').onclick = () => { performSignOut(); };\n$('sessionSwitchBtn').onclick = async () => {\n  $('sessionSwitchBtn').disabled = true;\n  try {\n    await claimSessionOnCloud();\n    setSessionBlockedState(false, '');\n    await syncFromCloud();\n    notify('Switched session to this device.');\n  } catch (e) {\n    notify('Could not switch session. Check connection.');\n  } finally {\n    $('sessionSwitchBtn').disabled = false;\n  }\n};\n$('sessionRetryBtn').onclick = () => { syncFromCloud(); };\n$('sessionSignOutBtn').onclick = () => { performSignOut(); };\n\n$('pinOpenSetBtn').onclick = () => resetPinForm('set');\n$('pinOpenChangeBtn').onclick = () => resetPinForm('change');\n$('pinOpenDisableBtn').onclick = () => resetPinForm('disable');\n$('pinCancelBtn').onclick = () => resetPinForm('idle');\n$('pinLockNowBtn').onclick = () => { $('profileOverlay').classList.add('hidden'); $('menuOverlay').classList.add('hidden'); showLockOverlay(); };\n\n$('qaOpenBtn').onclick = () => resetQaForm(true);\n$('qaCancelBtn').onclick = () => resetQaForm(false);\n$('qaSaveBtn').onclick = async () => {\n  $('qaFormError').textContent = '';\n  const question = $('qaQuestionInput').value.trim().slice(0, 160);\n  const answer = $('qaAnswerInput').value.trim();\n  if (question.length < 3) { $('qaFormError').textContent = 'Write a question (at least 3 characters).'; return; }\n  if (!answer) { $('qaFormError').textContent = 'Enter your secret answer.'; return; }\n  const salt = generateSaltHex();\n  const digest = await hashAnswer(answer, salt);\n  const existing = normalizePin(data.pinLock);\n  data.pinLock = Object.assign({}, existing, { pinQuestion: question, pinAnswerHash: digest, pinAnswerSalt: salt });\n  persist();\n  if (authSession && authSession.emailVerified) {\n    try { await pushQaToCloud(question, digest, salt); } catch (e) { $('qaFormError').textContent = 'Saved locally; cloud sync failed.'; }\n  }\n  resetQaForm(false);\n  renderQaUI();\n  notify('Recovery Q&A saved.');\n};\n\n$('pinSaveBtn').onclick = async () => {\n  $('pinFormError').textContent = '';\n  const cur = $('pinCurrentInput').value.replace(/\\D/g, '').slice(0, 6);\n  const nw = $('pinNewInput').value.replace(/\\D/g, '').slice(0, 6);\n  const cf = $('pinConfirmInput').value.replace(/\\D/g, '').slice(0, 6);\n  const currentCfg = normalizePin(data.pinLock);\n\n  if (pinMode === 'change' || pinMode === 'disable') {\n    if (!isValidPin(cur)) { $('pinFormError').textContent = 'Enter current 4–6 digit PIN.'; return; }\n    const okHash = await hashPin(cur, currentCfg.pinSalt);\n    if (!timingSafeEqual(okHash, currentCfg.pinHash)) { $('pinFormError').textContent = 'Current PIN is incorrect.'; return; }\n  }\n\n  let nextPin = {\n    pinEnabled: false, pinHash: '', pinSalt: '', pinLength: 0,\n    pinQuestion: currentCfg.pinQuestion || '',\n    pinAnswerHash: currentCfg.pinAnswerHash || '',\n    pinAnswerSalt: currentCfg.pinAnswerSalt || ''\n  };\n  if (pinMode !== 'disable') {\n    if (!isValidPin(nw)) { $('pinFormError').textContent = 'PIN must be 4 to 6 digits.'; return; }\n    if (nw !== cf) { $('pinFormError').textContent = 'PINs do not match.'; return; }\n    const salt = generateSaltHex();\n    const digest = await hashPin(nw, salt);\n    nextPin = Object.assign({}, nextPin, { pinEnabled: true, pinHash: digest, pinSalt: salt, pinLength: nw.length });\n  }\n\n  data.pinLock = nextPin;\n  persist();\n  if (authSession && authSession.emailVerified) {\n    try { await pushPinToCloud(nextPin); } catch (e) { $('pinFormError').textContent = 'Saved locally; cloud sync failed.'; }\n  }\n  unlockedThisSession = true;\n  resetPinForm('idle');\n  renderPinUI();\n  notify(nextPin.pinEnabled ? 'PIN Lock saved.' : 'PIN Lock disabled.');\n};\n\n$('scopeAppToggle').onclick = () => {\n  pinScope.lockApp = !pinScope.lockApp;\n  savePinScope();\n  renderPinScopeUI();\n};\n$('scopeBalanceToggle').onclick = () => {\n  pinScope.lockBalance = !pinScope.lockBalance;\n  savePinScope();\n  renderPinScopeUI();\n};\n$('closeBalancePin').onclick = closeBalancePinPopup;\n$('balancePinOverlay').onclick = e => { if (e.target === $('balancePinOverlay')) closeBalancePinPopup(); };\n$('miniPinForgotBtn').onclick = () => {\n  closeBalancePinPopup();\n  showLockOverlay('forgot');\n};\n\nasync function verifyAutoPin(candidate, seq) {\n  const cfg = normalizePin(data.pinLock);\n  if (!cfg.pinEnabled) return;\n  const digest = await hashPin(candidate, cfg.pinSalt);\n  if (pinVerifySeq !== seq) return;\n  if (timingSafeEqual(digest, cfg.pinHash)) {\n    pinFailCount = 0;\n    pinCooldownUntil = 0;\n    if (!cfg.pinLength || cfg.pinLength !== candidate.length) {\n      data.pinLock = Object.assign({}, cfg, { pinLength: candidate.length });\n      persist();\n      if (authSession && authSession.emailVerified) {\n        pushPinToCloud(data.pinLock).catch(() => {});\n      }\n    }\n    if (pinPurpose === 'balance') {\n      closeBalancePinPopup();\n      openAddMoneyPanel();\n    } else {\n      hideLockOverlay();\n    }\n    return;\n  }\n  const expectedLen = (cfg.pinLength >= 4 && cfg.pinLength <= 6) ? cfg.pinLength : 0;\n  const shouldFailNow = (expectedLen > 0 && candidate.length >= expectedLen) || candidate.length === 6;\n  if (!shouldFailNow) return;\n\n  pinFailCount++;\n  triggerPinShake();\n  let errText;\n  if (pinFailCount >= 5) {\n    pinCooldownUntil = Date.now() + 15000;\n    pinFailCount = 0;\n    errText = 'Too many tries. Wait 15 seconds.';\n  } else {\n    errText = 'Wrong PIN — try again (' + (5 - pinFailCount) + ' left)';\n  }\n  if (pinPurpose === 'balance') {\n    $('miniPinMsg').textContent = errText;\n    $('miniPinMsg').classList.add('err');\n  } else {\n    $('pinUnlockError').textContent = errText;\n  }\n  if (pinClearTimer) clearTimeout(pinClearTimer);\n  pinClearTimer = setTimeout(() => {\n    pinClearTimer = null;\n    if (pinVerifySeq === seq) {\n      pinEntry = '';\n      renderPinDots();\n    }\n  }, 140);\n}\n\nfunction handleKeypadClick(e) {\n  const btn = e.target.closest('button[data-key]');\n  if (!btn || Date.now() < pinCooldownUntil) return;\n  const k = btn.dataset.key;\n  const defaultMsg = pinPurpose === 'balance' ? 'Auto-opens on correct PIN' : 'Auto-unlocks on correct PIN';\n  const setMsg = msg => {\n    if (pinPurpose === 'balance') {\n      $('miniPinMsg').textContent = msg;\n      $('miniPinMsg').classList.remove('err');\n    } else {\n      $('pinUnlockError').textContent = msg;\n    }\n  };\n  if (k === 'clear' || k === 'del') {\n    pinVerifySeq++;\n    if (pinClearTimer) { clearTimeout(pinClearTimer); pinClearTimer = null; }\n    setMsg(defaultMsg);\n    pinEntry = k === 'clear' ? '' : pinEntry.slice(0, -1);\n    renderPinDots();\n    return;\n  }\n  if (pinClearTimer) {\n    clearTimeout(pinClearTimer);\n    pinClearTimer = null;\n    pinEntry = '';\n  }\n  if (pinEntry.length >= 6) return;\n  setMsg(defaultMsg);\n  pinEntry += k;\n  renderPinDots();\n  if (pinEntry.length >= 4) {\n    pinVerifySeq++;\n    verifyAutoPin(pinEntry, pinVerifySeq);\n  }\n}\n\n$('pinKeypad').onclick = handleKeypadClick;\n$('miniPinKeypad').onclick = handleKeypadClick;\n\n$('pinForgotBtn').onclick = () => setLockView('forgot');\n$('forgotBackBtn').onclick = () => setLockView('keypad');\n$('pinProfileForgotBtn').onclick = () => {\n  $('profileOverlay').classList.add('hidden');\n  resetPinForm('idle');\n  showLockOverlay('forgot');\n};\n\n$('forgotQaVerifyBtn').onclick = async () => {\n  $('forgotQaError').textContent = '';\n  const cfg = normalizePin(data.pinLock);\n  if (!isQaConfigured(cfg)) return;\n  const ans = $('forgotQaAnswerInput').value.trim();\n  if (!ans) { $('forgotQaError').textContent = 'Enter your answer.'; return; }\n  $('forgotQaVerifyBtn').disabled = true;\n  try {\n    const actual = await hashAnswer(ans, cfg.pinAnswerSalt);\n    if (!timingSafeEqual(actual, cfg.pinAnswerHash)) {\n      $('forgotQaError').textContent = 'Wrong answer — please try again.';\n      return;\n    }\n    $('forgotQaAnswerInput').value = '';\n    setLockView('newPin');\n  } finally {\n    $('forgotQaVerifyBtn').disabled = false;\n  }\n};\n\n$('forgotVerifyBtn').onclick = async () => {\n  const pw = $('forgotPasswordInput').value;\n  $('forgotCloudError').textContent = '';\n  if (!pw) { $('forgotCloudError').textContent = 'Enter your account password.'; return; }\n  $('forgotVerifyBtn').disabled = true;\n  try {\n    await authRequest('signInWithPassword', authSession.email, pw);\n    $('forgotPasswordInput').value = '';\n    setLockView('newPin');\n  } catch (err) {\n    $('forgotCloudError').textContent = 'Wrong password or network error.';\n  } finally {\n    $('forgotVerifyBtn').disabled = false;\n  }\n};\n\n$('forgotSignOutBtn').onclick = () => { performSignOut(); };\n\nasync function applyResetPin(nextPin, msg) {\n  const existing = normalizePin(data.pinLock);\n  const merged = Object.assign({}, existing, {\n    pinEnabled: Boolean(nextPin.pinEnabled),\n    pinHash: nextPin.pinEnabled ? nextPin.pinHash : '',\n    pinSalt: nextPin.pinEnabled ? nextPin.pinSalt : '',\n    pinLength: nextPin.pinEnabled ? (nextPin.pinLength || 0) : 0\n  });\n  data.pinLock = merged;\n  persist();\n  if (authSession && authSession.emailVerified) {\n    try { await pushPinToCloud(merged); }\n    catch (e) { notify('Saved locally; cloud sync pending.'); }\n  }\n  pinFailCount = 0;\n  pinCooldownUntil = 0;\n  hideLockOverlay();\n  renderPinUI();\n  notify(msg);\n}\n\n$('forgotLocalResetBtn').onclick = () => {\n  applyResetPin({ pinEnabled: false, pinHash: '', pinSalt: '', pinLength: 0 }, 'Local PIN reset.');\n};\n\n$('resetSaveNewPinBtn').onclick = async () => {\n  $('resetNewPinError').textContent = '';\n  const nw = $('resetNewPinInput').value.replace(/\\D/g, '').slice(0, 6);\n  const cf = $('resetConfirmPinInput').value.replace(/\\D/g, '').slice(0, 6);\n  if (!isValidPin(nw)) { $('resetNewPinError').textContent = 'PIN must be 4 to 6 digits.'; return; }\n  if (nw !== cf) { $('resetNewPinError').textContent = 'PINs do not match.'; return; }\n  const salt = generateSaltHex();\n  const digest = await hashPin(nw, salt);\n  await applyResetPin({ pinEnabled: true, pinHash: digest, pinSalt: salt, pinLength: nw.length }, 'New PIN saved & unlocked.');\n};\n\n$('resetRemovePinBtn').onclick = () => {\n  applyResetPin({ pinEnabled: false, pinHash: '', pinSalt: '', pinLength: 0 }, 'PIN Lock removed.');\n};\n\n$('menuBtn').onclick = () => $('menuOverlay').classList.remove('hidden');\n$('closeMenu').onclick = () => $('menuOverlay').classList.add('hidden');\n$('menuOverlay').onclick = e => { if (e.target === $('menuOverlay')) $('menuOverlay').classList.add('hidden'); };\n\nfunction openAddMoneyPanel() {\n  setDefaultDateTime('add');\n  $('addPanel').classList.remove('hidden');\n  $('addError').textContent = '';\n  $('addAmount').focus();\n}\n$('openAdd').onclick = () => {\n  if (isPinActive() && pinScope.lockBalance) {\n    openBalancePinPopup();\n    return;\n  }\n  openAddMoneyPanel();\n};\n$('closeAdd').onclick = () => $('addPanel').classList.add('hidden');\n$('category').onchange = () => { if ($('category').value && $('expenseError').textContent === 'Please select an expense category.') $('expenseError').textContent = ''; };\n\n$('saveAdd').onclick = async () => {\n  const n = Number($('addAmount').value);\n  if (!Number.isFinite(n) || n <= 0) { $('addError').textContent = 'Enter a valid amount.'; return; }\n  const amount = round2(n);\n  if (amount > 1000000000) { $('addError').textContent = 'Amount exceeds limit.'; return; }\n  const txId = makeTxId();\n  const nowMs = Date.now();\n  const note = $('addNote').value.trim().slice(0, 500);\n  const dateLabel = timestamp($('addDate').value, $('addTime').value);\n  const tx = { id: txId, mode: 'add', amount, note, date: dateLabel, createdAtMs: nowMs };\n  data.balance = clampBalance(round2(data.balance + amount));\n  data.income = clampBalance(round2(data.income + amount));\n  data.history.unshift(tx);\n  $('addAmount').value = ''; setDefaultDateTime('add'); $('addNote').value = ''; $('addError').textContent = '';\n  $('addPanel').classList.add('hidden');\n  filter = 'Added'; setFilterButtons(); persist();\n  if (authSession) {\n    pendingOps.push({ id: txId, mode: 'add', amount, category: '', note, dateLabel, clientCreatedAtMs: nowMs, baseVersion: syncMeta.syncVersion, deviceId });\n    savePendingOps();\n    renderCloudUI();\n    if (isOnline() && authSession.emailVerified && !sessionBlocked) {\n      const res = await flushPendingQueue(false);\n      await syncFromCloud();\n      if (res && !res.error && !res.blocked && !res.conflictDropped && !res.insufficientDropped && res.syncedCount > 0) {\n        notify('Money added & synced.');\n      }\n    } else {\n      notify('Saved offline — will auto-sync when online.');\n    }\n  } else {\n    notify('Money added.');\n  }\n};\n\n$('saveExpense').onclick = async () => {\n  const n = Number($('expenseAmount').value);\n  if (!Number.isFinite(n) || n <= 0) { $('expenseError').textContent = 'Enter a valid amount.'; return; }\n  const selectedCategory = $('category').value;\n  if (!selectedCategory) { $('expenseError').textContent = 'Please select an expense category.'; return; }\n  const amount = round2(n);\n  if (amount > 1000000000) { $('expenseError').textContent = 'Amount exceeds limit.'; return; }\n  if (amount > data.balance) { $('expenseError').textContent = 'Insufficient balance!'; return; }\n  const txId = makeTxId();\n  const nowMs = Date.now();\n  const note = $('expenseNote').value.trim().slice(0, 500);\n  const dateLabel = timestamp($('expenseDate').value, $('expenseTime').value);\n  const tx = { id: txId, mode: 'expense', amount, category: selectedCategory, note, date: dateLabel, createdAtMs: nowMs };\n  data.balance = clampBalance(round2(data.balance - amount));\n  data.spent = clampBalance(round2(data.spent + amount));\n  data.history.unshift(tx);\n  $('expenseAmount').value = ''; $('category').value = ''; setDefaultDateTime('expense'); $('expenseNote').value = ''; $('expenseError').textContent = '';\n  filter = 'Expense'; setFilterButtons(); persist();\n  if (authSession) {\n    pendingOps.push({ id: txId, mode: 'expense', amount, category: selectedCategory, note, dateLabel, clientCreatedAtMs: nowMs, baseVersion: syncMeta.syncVersion, deviceId });\n    savePendingOps();\n    renderCloudUI();\n    if (isOnline() && authSession.emailVerified && !sessionBlocked) {\n      const res = await flushPendingQueue(false);\n      await syncFromCloud();\n      if (res && !res.error && !res.blocked && !res.conflictDropped && !res.insufficientDropped && res.syncedCount > 0) {\n        notify('Expense saved & synced.');\n      }\n    } else {\n      notify('Saved offline — will auto-sync when online.');\n    }\n  } else {\n    notify('Expense saved.');\n  }\n};\n\ndocument.querySelectorAll('[data-filter]').forEach(b => { b.onclick = () => { filter = b.dataset.filter; setFilterButtons(); }; });\n$('homeNav').onclick = () => page('home');\n$('historyNav').onclick = () => page('history');\n\nconst THEME_KEY = 'moneyTrackerTheme_local';\nfunction isDarkMode() {\n  return document.body.classList.contains('dark');\n}\nfunction applyTheme(dark) {\n  document.body.classList.toggle('dark', dark);\n  $('darkModeToggle').setAttribute('aria-checked', String(dark));\n  $('darkModeTrack').classList.toggle('on', dark);\n  renderProfile();\n}\n$('darkModeToggle').onclick = () => {\n  const next = !isDarkMode();\n  try { localStorage.setItem(THEME_KEY, next ? 'dark' : 'light'); } catch (e) {}\n  applyTheme(next);\n};\n\nwindow.addEventListener('online', () => {\n  renderCloudUI();\n  if (authSession) syncFromCloud();\n});\nwindow.addEventListener('offline', () => {\n  setSessionBlockedState(false, '');\n  renderCloudUI();\n});\n\nsetDefaultDateTime('add');\nsetDefaultDateTime('expense');\ninitDeviceId();\nreadPendingOps();\nreadSyncMeta();\nreadAuth();\nreadLocal();\nreadPinScope();\ntry { applyTheme(localStorage.getItem(THEME_KEY) === 'dark'); } catch (e) { applyTheme(false); }\nrender();\nif (isPinActive() && pinScope.lockApp) showLockOverlay();\nif (authSession) syncFromCloud();\n</script>\n</body>\n</html>\n";

export const ANDROID_PROJECT_FILES: AndroidProjectFile[] = [
  {
    path: 'settings.gradle.kts',
    folder: 'Root',
    name: 'settings.gradle.kts',
    language: 'gradle',
    description: 'Defines project name, repositories, and includes the :app module.',
    content: `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "MyMoneyTracker"
include(":app")
`
  },
  {
    path: 'build.gradle.kts',
    folder: 'Root',
    name: 'build.gradle.kts',
    language: 'gradle',
    description: 'Top-level Gradle plugins for Android application and Kotlin.',
    content: `plugins {
    id("com.android.application") version "8.7.3" apply false
    id("org.jetbrains.kotlin.android") version "2.0.21" apply false
}
`
  },
  {
    path: 'gradle.properties',
    folder: 'Root',
    name: 'gradle.properties',
    language: 'properties',
    description: 'JVM memory settings and AndroidX configuration flags.',
    content: `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
kotlin.code.style=official
android.nonTransitiveRClass=true
`
  },
  {
    path: 'gradle/wrapper/gradle-wrapper.properties',
    folder: 'gradle/wrapper',
    name: 'gradle-wrapper.properties',
    language: 'properties',
    description: 'Pins Gradle 8.9 for consistent builds in Android Studio and CLI.',
    content: `distributionBase=GRADLE_USER_HOME
distributionPath=wrapper/dists
distributionUrl=https\\://services.gradle.org/distributions/gradle-8.9-bin.zip
networkTimeout=10000
validateDistributionUrl=true
zipStoreBase=GRADLE_USER_HOME
zipStorePath=wrapper/dists
`
  },
  {
    path: '.gitignore',
    folder: 'Root',
    name: '.gitignore',
    language: 'text',
    description: 'Ignores build outputs, local SDK path, and signing keystores.',
    content: `*.iml
.gradle/
/local.properties
/.idea/
.DS_Store
/build/
/app/build/
/captures/
.externalNativeBuild/
.cxx/
*.jks
*.keystore
`
  },
  {
    path: 'app/build.gradle.kts',
    folder: 'app',
    name: 'build.gradle.kts',
    language: 'gradle',
    description: 'App module config targeting Android 7.0 (API 24) through Android 15 (API 35).',
    content: `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.mymoneytracker.app"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.mymoneytracker.app"
        minSdk = 24
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"
    }

    buildTypes {
        debug {
            applicationIdSuffix = ""
            isDebuggable = true
        }
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("com.google.android.material:material:1.12.0")
}
`
  },
  {
    path: 'app/proguard-rules.pro',
    folder: 'app',
    name: 'proguard-rules.pro',
    language: 'proguard',
    description: 'Keeps JavaScript bridge methods intact when building minified release APKs.',
    content: `-keepattributes JavascriptInterface
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class com.mymoneytracker.app.StorageBridge { *; }
`
  },
  {
    path: 'app/src/main/AndroidManifest.xml',
    folder: 'app/src/main',
    name: 'AndroidManifest.xml',
    language: 'xml',
    description: 'Manifest with Internet permission for optional Firebase cloud sync.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-permission android:name="android.permission.INTERNET" />

    <application
        android:allowBackup="true"
        android:dataExtractionRules="@xml/data_extraction_rules"
        android:fullBackupContent="@xml/backup_rules"
        android:icon="@mipmap/ic_launcher"
        android:label="@string/app_name"
        android:roundIcon="@mipmap/ic_launcher_round"
        android:supportsRtl="true"
        android:theme="@style/Theme.MyMoneyTracker">

        <activity
            android:name=".MainActivity"
            android:configChanges="orientation|screenSize|screenLayout|keyboardHidden"
            android:exported="true"
            android:windowSoftInputMode="adjustResize">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>

    </application>
</manifest>
`
  },
  {
    path: 'app/src/main/java/com/mymoneytracker/app/MainActivity.kt',
    folder: 'app/src/main/java/com/mymoneytracker/app',
    name: 'MainActivity.kt',
    language: 'kotlin',
    description: 'Hosts the offline WebView, system bar insets, back button handling, native dialogs, and SAF backup export/restore.',
    content: `package com.mymoneytracker.app

import android.annotation.SuppressLint
import android.graphics.Bitmap
import android.content.Intent
import android.graphics.BitmapFactory
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.util.Base64
import android.view.ViewGroup
import android.webkit.JsResult
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.nio.charset.StandardCharsets

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private var pendingBackupJson: String? = null

    private val exportBackupLauncher =
        registerForActivityResult(ActivityResultContracts.CreateDocument("application/json")) { uri ->
            val payload = pendingBackupJson
            pendingBackupJson = null
            if (uri == null || payload == null) return@registerForActivityResult

            try {
                contentResolver.openOutputStream(uri)?.use { stream ->
                    stream.write(payload.toByteArray(StandardCharsets.UTF_8))
                    stream.flush()
                }
                Toast.makeText(this, "Backup saved successfully.", Toast.LENGTH_SHORT).show()
            } catch (e: Exception) {
                Toast.makeText(this, "Could not save backup file.", Toast.LENGTH_LONG).show()
            }
        }

    private val importBackupLauncher =
        registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
            if (uri == null) return@registerForActivityResult

            try {
                val content = contentResolver.openInputStream(uri)?.use { stream ->
                    stream.bufferedReader(StandardCharsets.UTF_8).readText()
                } ?: return@registerForActivityResult

                val quoted = JSONObject.quote(content)
                webView.evaluateJavascript("window.onBackupImported($quoted);", null)
            } catch (e: Exception) {
                Toast.makeText(this, "Could not read backup file.", Toast.LENGTH_LONG).show()
            }
        }

    private val pickProfilePhotoLauncher =
        registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
            if (uri == null) return@registerForActivityResult
            try {
                val dataUrl = decodeSquarePhotoDataUrl(uri)
                if (dataUrl != null) {
                    val quoted = JSONObject.quote(dataUrl)
                    webView.evaluateJavascript("window.onProfilePhotoSelected($quoted);", null)
                } else {
                    Toast.makeText(this, "Could not load selected image.", Toast.LENGTH_SHORT).show()
                }
            } catch (e: Exception) {
                Toast.makeText(this, "Could not load selected image.", Toast.LENGTH_SHORT).show()
            }
        }

    private fun decodeSquarePhotoDataUrl(uri: Uri): String? {
        val boundsOpts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        contentResolver.openInputStream(uri)?.use { stream ->
            BitmapFactory.decodeStream(stream, null, boundsOpts)
        }
        if (boundsOpts.outWidth <= 0 || boundsOpts.outHeight <= 0) return null

        var sampleSize = 1
        while (boundsOpts.outWidth / sampleSize > 1024 || boundsOpts.outHeight / sampleSize > 1024) {
            sampleSize *= 2
        }

        val decodeOpts = BitmapFactory.Options().apply { inSampleSize = sampleSize }
        val decoded = contentResolver.openInputStream(uri)?.use { stream ->
            BitmapFactory.decodeStream(stream, null, decodeOpts)
        } ?: return null

        val side = minOf(decoded.width, decoded.height)
        val x = (decoded.width - side) / 2
        val y = (decoded.height - side) / 2
        val cropped = Bitmap.createBitmap(decoded, x, y, side, side)
        val scaled = Bitmap.createScaledBitmap(cropped, 256, 256, true)

        val out = ByteArrayOutputStream()
        scaled.compress(Bitmap.CompressFormat.JPEG, 82, out)

        if (cropped !== decoded) cropped.recycle()
        if (scaled !== cropped) scaled.recycle()
        decoded.recycle()

        val encoded = Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
        return "data:image/jpeg;base64,$encoded"
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        WindowCompat.setDecorFitsSystemWindows(window, false)
        window.statusBarColor = Color.parseColor("#173f35")
        window.navigationBarColor = Color.WHITE
        WindowInsetsControllerCompat(window, window.decorView).apply {
            isAppearanceLightStatusBars = false
            isAppearanceLightNavigationBars = true
        }

        val root = FrameLayout(this).apply {
            setBackgroundColor(Color.parseColor("#f4f7f5"))
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }

        webView = WebView(this).apply {
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
            setBackgroundColor(Color.parseColor("#f4f7f5"))
        }

        root.addView(webView)
        setContentView(root)

        ViewCompat.setOnApplyWindowInsetsListener(root) { view, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
            val bottom = maxOf(bars.bottom, ime.bottom)
            view.setPadding(bars.left, bars.top, bars.right, bottom)
            insets
        }

        configureWebView()
        setupBackNavigation()

        if (savedInstanceState == null) {
            webView.loadUrl("file:///android_asset/index.html")
        } else {
            webView.restoreState(savedInstanceState)
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun configureWebView() {
        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            cacheMode = WebSettings.LOAD_NO_CACHE
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            builtInZoomControls = false
            displayZoomControls = false
            textZoom = 100
        }

        val bridge = StorageBridge(
            context = this,
            onRequestExport = { json ->
                runOnUiThread {
                    pendingBackupJson = json
                    exportBackupLauncher.launch("My_Money_Tracker_Backup.json")
                }
            },
            onRequestImport = {
                runOnUiThread {
                    importBackupLauncher.launch(arrayOf("application/json", "text/plain", "*/*"))
                }
            },
            onRequestPickPhoto = {
                runOnUiThread {
                    pickProfilePhotoLauncher.launch(arrayOf("image/*"))
                }
            }
        )
        webView.addJavascriptInterface(bridge, "AndroidBridge")

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean {
                val url = request?.url?.toString().orEmpty()
                if (url.startsWith("tel:")) {
                    try {
                        startActivity(Intent(Intent.ACTION_DIAL, Uri.parse(url)))
                    } catch (_: Exception) {}
                    return true
                }
                return !url.startsWith("file:///android_asset/")
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onJsAlert(
                view: WebView?,
                url: String?,
                message: String?,
                result: JsResult?
            ): Boolean {
                AlertDialog.Builder(this@MainActivity)
                    .setTitle(getString(R.string.app_name))
                    .setMessage(message.orEmpty())
                    .setPositiveButton("OK") { _, _ -> result?.confirm() }
                    .setOnCancelListener { result?.cancel() }
                    .show()
                return true
            }

            override fun onJsConfirm(
                view: WebView?,
                url: String?,
                message: String?,
                result: JsResult?
            ): Boolean {
                AlertDialog.Builder(this@MainActivity)
                    .setTitle(getString(R.string.app_name))
                    .setMessage(message.orEmpty())
                    .setPositiveButton("Confirm") { _, _ -> result?.confirm() }
                    .setNegativeButton("Cancel") { _, _ -> result?.cancel() }
                    .setOnCancelListener { result?.cancel() }
                    .show()
                return true
            }
        }
    }

    private fun setupBackNavigation() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                webView.evaluateJavascript("window.onAndroidBack && window.onAndroidBack()") { result ->
                    if (result != "true") {
                        isEnabled = false
                        onBackPressedDispatcher.onBackPressed()
                        isEnabled = true
                    }
                }
            }
        })
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    override fun onDestroy() {
        webView.removeJavascriptInterface("AndroidBridge")
        webView.destroy()
        super.onDestroy()
    }
}
`
  },
  {
    path: 'app/src/main/java/com/mymoneytracker/app/StorageBridge.kt',
    folder: 'app/src/main/java/com/mymoneytracker/app',
    name: 'StorageBridge.kt',
    language: 'kotlin',
    description: 'Persists ledger JSON atomically inside private internal storage so cache clears never lose records.',
    content: `package com.mymoneytracker.app

import android.content.Context
import android.os.Handler
import android.os.Looper
import android.webkit.JavascriptInterface
import android.widget.Toast
import org.json.JSONObject
import java.io.File
import java.nio.charset.StandardCharsets

class StorageBridge(
    private val context: Context,
    private val onRequestExport: (String) -> Unit,
    private val onRequestImport: () -> Unit,
    private val onRequestPickPhoto: () -> Unit
) {
    private val fileLock = Any()
    private val mainHandler = Handler(Looper.getMainLooper())
    private val dataFile: File
        get() = File(context.filesDir, "money_tracker_data.json")

    @JavascriptInterface
    fun isAndroidApp(): Boolean = true

    @JavascriptInterface
    fun loadData(): String {
        synchronized(fileLock) {
            return try {
                if (dataFile.exists()) {
                    dataFile.readText(StandardCharsets.UTF_8)
                } else {
                    ""
                }
            } catch (e: Exception) {
                ""
            }
        }
    }

    @JavascriptInterface
    fun saveData(json: String): Boolean {
        synchronized(fileLock) {
            return try {
                val parsed = JSONObject(json)
                if (!parsed.has("history") || !parsed.has("balance")) {
                    return false
                }
                val tempFile = File(context.filesDir, "money_tracker_data.json.tmp")
                tempFile.writeText(json, StandardCharsets.UTF_8)
                if (!tempFile.renameTo(dataFile)) {
                    dataFile.writeText(json, StandardCharsets.UTF_8)
                    tempFile.delete()
                }
                true
            } catch (e: Exception) {
                false
            }
        }
    }

    @JavascriptInterface
    fun exportBackup(json: String) {
        onRequestExport(json)
    }

    @JavascriptInterface
    fun importBackup() {
        onRequestImport()
    }

    @JavascriptInterface
    fun pickProfilePhoto() {
        onRequestPickPhoto()
    }

    @JavascriptInterface
    fun showToast(message: String) {
        mainHandler.post {
            Toast.makeText(context, message, Toast.LENGTH_SHORT).show()
        }
    }
}
`
  },
  {
    path: 'app/src/main/assets/index.html',
    folder: 'app/src/main/assets',
    name: 'index.html',
    language: 'html',
    description: 'Money Tracker interface with native storage, optional Firebase cloud sync, and 4–6 digit App PIN lock.',
    content: OFFLINE_TRACKER_HTML
  },
  {
    path: 'app/src/main/res/values/strings.xml',
    folder: 'app/src/main/res/values',
    name: 'strings.xml',
    language: 'xml',
    description: 'App display name shown on the Android launcher and dialogs.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">My Money Tracker</string>
</resources>
`
  },
  {
    path: 'app/src/main/res/values/colors.xml',
    folder: 'app/src/main/res/values',
    name: 'colors.xml',
    language: 'xml',
    description: 'Brand color palette matching the deep pine and emerald tracker UI.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="primary_pine">#173f35</color>
    <color name="primary_emerald">#198754</color>
    <color name="expense_red">#c53b42</color>
    <color name="canvas_sage">#f4f7f5</color>
    <color name="white">#ffffff</color>
</resources>
`
  },
  {
    path: 'app/src/main/res/values/themes.xml',
    folder: 'app/src/main/res/values',
    name: 'themes.xml',
    language: 'xml',
    description: 'No-action-bar Material theme with pine status bar and light navigation bar.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="Theme.MyMoneyTracker" parent="Theme.MaterialComponents.Light.NoActionBar">
        <item name="colorPrimary">@color/primary_pine</item>
        <item name="colorPrimaryVariant">@color/primary_pine</item>
        <item name="colorSecondary">@color/primary_emerald</item>
        <item name="android:windowBackground">@color/canvas_sage</item>
        <item name="android:statusBarColor">@color/primary_pine</item>
        <item name="android:navigationBarColor">@color/white</item>
    </style>
</resources>
`
  },
  {
    path: 'app/src/main/res/xml/backup_rules.xml',
    folder: 'app/src/main/res/xml',
    name: 'backup_rules.xml',
    language: 'xml',
    description: 'Includes internal money ledger JSON in Android Auto Backup.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<full-backup-content>
    <include domain="file" path="money_tracker_data.json" />
</full-backup-content>
`
  },
  {
    path: 'app/src/main/res/xml/data_extraction_rules.xml',
    folder: 'app/src/main/res/xml',
    name: 'data_extraction_rules.xml',
    language: 'xml',
    description: 'Android 12+ device transfer and cloud backup rules for offline data.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<data-extraction-rules>
    <cloud-backup>
        <include domain="file" path="money_tracker_data.json" />
    </cloud-backup>
    <device-transfer>
        <include domain="file" path="money_tracker_data.json" />
    </device-transfer>
</data-extraction-rules>
`
  },
  {
    path: 'app/src/main/res/drawable/ic_launcher_background.xml',
    folder: 'app/src/main/res/drawable',
    name: 'ic_launcher_background.xml',
    language: 'xml',
    description: 'Adaptive launcher icon deep pine background.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#173f35"
        android:pathData="M0,0h108v108h-108z" />
</vector>
`
  },
  {
    path: 'app/src/main/res/drawable/ic_launcher_foreground.xml',
    folder: 'app/src/main/res/drawable',
    name: 'ic_launcher_foreground.xml',
    language: 'xml',
    description: 'Adaptive launcher icon wallet and balance glyph inside the Android safe zone.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#FFFFFF"
        android:pathData="M34,36h40c3.31,0 6,2.69 6,6v24c0,3.31 -2.69,6 -6,6H34c-3.31,0 -6,-2.69 -6,-6V42c0,-3.31 2.69,-6 6,-6z" />
    <path
        android:fillColor="#173f35"
        android:pathData="M34,40h40c1.1,0 2,0.9 2,2v24c0,1.1 -0.9,2 -2,2H34c-1.1,0 -2,-0.9 -2,-2V42c0,-1.1 0.9,-2 2,-2z" />
    <path
        android:fillColor="#198754"
        android:pathData="M62,48h16v12h-16c-3.31,0 -6,-2.69 -6,-6s2.69,-6 6,-6z" />
    <path
        android:fillColor="#FFFFFF"
        android:pathData="M62,54m-2.5,0a2.5,2.5 0,1 1,5 0a2.5,2.5 0,1 1,-5 0" />
    <path
        android:fillColor="#c7e1d5"
        android:pathData="M38,48h12v3H38zM38,55h9v3H38z" />
</vector>
`
  },
  {
    path: 'app/src/main/res/mipmap-anydpi/ic_launcher.xml',
    folder: 'app/src/main/res/mipmap-anydpi',
    name: 'ic_launcher.xml',
    language: 'xml',
    description: 'Fallback launcher icon for Android 7.0–7.1 (API 24–25) devices.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item android:drawable="@drawable/ic_launcher_background" />
    <item android:drawable="@drawable/ic_launcher_foreground" />
</layer-list>
`
  },
  {
    path: 'app/src/main/res/mipmap-anydpi/ic_launcher_round.xml',
    folder: 'app/src/main/res/mipmap-anydpi',
    name: 'ic_launcher_round.xml',
    language: 'xml',
    description: 'Fallback round launcher icon for Android 7.0–7.1 (API 24–25) devices.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item android:drawable="@drawable/ic_launcher_background" />
    <item android:drawable="@drawable/ic_launcher_foreground" />
</layer-list>
`
  },
  {
    path: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml',
    folder: 'app/src/main/res/mipmap-anydpi-v26',
    name: 'ic_launcher.xml',
    language: 'xml',
    description: 'Standard adaptive icon binding for Android 8.0+ launchers.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
</adaptive-icon>
`
  },
  {
    path: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml',
    folder: 'app/src/main/res/mipmap-anydpi-v26',
    name: 'ic_launcher_round.xml',
    language: 'xml',
    description: 'Round adaptive icon binding for Pixel and circular Android launchers.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
</adaptive-icon>
`
  },
  {
    path: '.github/workflows/build-apk.yml',
    folder: '.github/workflows',
    name: 'build-apk.yml',
    language: 'yaml',
    description: 'Automated GitHub Actions workflow to compile a downloadable debug APK with zero local setup.',
    content: `name: Build Android APK

on:
  push:
    branches: [ main, master ]
  workflow_dispatch:

jobs:
  build:
    runs-on: ubuntu-latest

    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Set up JDK 17
        uses: actions/setup-java@v5
        with:
          distribution: temurin
          java-version: '17'

      - name: Set up Android SDK 35
        run: |
          SDK_ROOT="\${ANDROID_HOME:-\${ANDROID_SDK_ROOT:-/usr/local/lib/android/sdk}}"
          echo "ANDROID_HOME=\$SDK_ROOT" >> "\$GITHUB_ENV"
          echo "ANDROID_SDK_ROOT=\$SDK_ROOT" >> "\$GITHUB_ENV"
          echo "\$SDK_ROOT/platform-tools" >> "\$GITHUB_PATH"
          if [ -x "\$SDK_ROOT/cmdline-tools/latest/bin/sdkmanager" ]; then
            SDKMANAGER="\$SDK_ROOT/cmdline-tools/latest/bin/sdkmanager"
          else
            SDKMANAGER="\$(find "\$SDK_ROOT/cmdline-tools" -name sdkmanager -type f 2>/dev/null | sort -V | tail -n 1)"
          fi
          if [ -n "\$SDKMANAGER" ]; then
            echo "Using sdkmanager: \$SDKMANAGER"
            yes | "\$SDKMANAGER" --sdk_root="\$SDK_ROOT" --licenses > /dev/null 2>&1 || true
            if [ ! -d "\$SDK_ROOT/platforms/android-35" ] || [ ! -d "\$SDK_ROOT/build-tools/35.0.0" ]; then
              "\$SDKMANAGER" --sdk_root="\$SDK_ROOT" "platforms;android-35" "build-tools;35.0.0"
            else
              echo "Android SDK 35 and build-tools 35.0.0 already installed."
            fi
          fi
          echo "sdk.dir=\$SDK_ROOT" > local.properties

      - name: Set up Gradle 8.9
        uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: '8.9'

      - name: Build Debug APK
        run: gradle assembleDebug --stacktrace

      - name: Upload APK artifact
        uses: actions/upload-artifact@v4
        with:
          name: MyMoneyTracker-debug-apk
          path: app/build/outputs/apk/debug/app-debug.apk
`
  },
  {
    path: 'README.md',
    folder: 'Root',
    name: 'README.md',
    language: 'markdown',
    description: 'Complete instructions for building debug and signed release APKs.',
    content: `# My Money Tracker (Android APK Project)

Complete offline Android project converted from the HTML money tracker.

## Preserved Features (English)
- Total Available Balance card with quick Add Money edit button
- Total Added and Total Spent summary stats (formatted in \`৳\`)
- Add Money panel with Amount and Optional Note
- Expense Entry with Amount, Expense Category (Fuel, House Rent, Electricity Bill, Groceries, Mini Spends), Expense Note, and insufficient balance validation
- Transaction History page with All / Added / Expense filter tabs
- Asia/Dhaka (\`en-GB\`) timestamps on every entry
- Portable JSON Backup export (\`My_Money_Tracker_Backup.json\`) and Restore import
- Offline Mode with zero internet permission required

## Android Improvements
- Atomic internal file storage (\`filesDir/money_tracker_data.json\`) that survives WebView cache clears
- Native Android Storage Access Framework (SAF) file picker for reliable backup export and restore on Android 10–15
- Edge-to-edge status bar (\`#173f35\`), light navigation bar, and soft-keyboard inset handling
- Native Material confirmation and alert dialogs
- Android Back button closes Add Money or returns to Home before exiting
- Adaptive vector launcher icon

## Method 1: Build APK with Android Studio (Recommended)
1. Install Android Studio (Ladybug or newer) with Android SDK 35.
2. Open this folder via **File → Open**.
3. Wait for Gradle Sync to finish downloading dependencies.
4. Click **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
5. Click **locate** in the notification banner to find:
   \`app/build/outputs/apk/debug/app-debug.apk\`

### Build a Signed Release APK
1. Click **Build → Generate Signed Bundle / APK...**
2. Select **APK** → **Next**.
3. Create a new keystore (save the \`.jks\` file and passwords safely).
4. Choose **release** build variant and click **Create**.
5. Output location: \`app/release/app-release.apk\`

## Method 2: Build APK from Command Line
Make sure JDK 17, Android SDK 35, and Gradle 8.9 are installed and \`ANDROID_HOME\` is set.

\`\`\`bash
# Debug APK
gradle assembleDebug

# Output:
# app/build/outputs/apk/debug/app-debug.apk
\`\`\`

## Method 3: Cloud Build via GitHub Actions (No Android Studio Needed)
1. Create a new GitHub repository and upload this project folder.
2. Open the **Actions** tab and run **Build Android APK**.
3. When the job completes, download \`MyMoneyTracker-debug-apk\` and extract \`app-debug.apk\`.

## Install on an Android Phone
1. Copy \`app-debug.apk\` (or signed \`app-release.apk\`) to your Android phone.
2. Open the file from your **Files** app.
3. If prompted, enable **Install unknown apps** for your file manager.
4. Tap **Install**, then **Open**.

## Compatibility
- Minimum Android version: Android 7.0 (API 24)
- Target Android version: Android 15 (API 35)
- Permissions required: None (100% offline)
`
  }
];
