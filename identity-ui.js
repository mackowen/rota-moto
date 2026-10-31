(() => {
  'use strict';
  const API = String(window.ROTA_MOTO_API_BASE || '/api').replace(/\/$/u, '');
  let csrf = null;
  let current = null;
  const LOCAL_MODE_KEY = 'rotaMoto.motoboy.local-mode.v1';
  function readLocalMode() { try { return localStorage.getItem(LOCAL_MODE_KEY) === '1'; } catch (_) { return false; } }
  function writeLocalMode(enabled) { try { enabled ? localStorage.setItem(LOCAL_MODE_KEY, '1') : localStorage.removeItem(LOCAL_MODE_KEY); } catch (_) { /* O modo local continua disponível nesta página. */ } }
  let offlineMode = readLocalMode();
  let invitationKind = 'membership_invitation';
  const sessionReadGuard = window.RotaMotoSessionGuard.createSessionReadGuard();
  function invalidateSessionReads() {
    sessionReadGuard.invalidate();
    window.RotaMotoSessionGuard?.invalidateSessionRead?.();
  }
  let working = false;
  let mfaStarting = false;
  const codeMessages = {
    INVALID_CREDENTIALS: 'Email ou senha inválidos.', CURRENT_PASSWORD_INVALID: 'A senha atual não confere.', PASSWORD_UNCHANGED: 'Escolha uma senha diferente da atual.', MFA_REQUIRED: 'Esta conta precisa de um código de verificação. Configure o aplicativo autenticador para entrar.', MFA_PROVIDER_UNAVAILABLE: 'A verificação em duas etapas está temporariamente indisponível. Tente novamente mais tarde.', CSRF_INVALID: 'A sessão de segurança foi renovada. Tente configurar novamente; se o erro continuar, atualize a página.',
    UNAUTHENTICATED: 'Sua sessão expirou. Entre novamente.', EMAIL_PROVIDER_NOT_CONFIGURED: 'Convites e recuperação ainda dependem da configuração segura de entrega de email.',
    FORBIDDEN: 'Seu perfil não permite esta ação.', LAST_OWNER_REQUIRED: 'A empresa precisa manter ao menos um responsável principal ativo.',
    INVALID_STATE_TRANSITION: 'Esta mudança de estado não é permitida.', EMAIL_DELIVERY_FAILED: 'Não foi possível entregar o convite. Nenhum link utilizável foi enviado.', AUTHENTICATION_REQUIRED: 'Entre na conta existente para aceitar este convite.', CONFLICT: 'A conta já possui um vínculo ou estado incompatível.',
    RATE_LIMITED: 'Muitas tentativas. Aguarde antes de tentar novamente.', NETWORK: 'Sem conexão com o servidor. Os dados salvos neste aparelho continuam disponíveis; ações que precisam do servidor ficam pausadas.'
  };
  const host = document.createElement('div');
  host.id = 'rmIdentityRoot';
  host.innerHTML = `<button type="button" class="rm-account-trigger" aria-label="Abrir conta e acesso" aria-controls="rmIdentityPanel" aria-expanded="false">Conta</button>
    <section id="rmIdentityPanel" class="rm-identity-panel" role="dialog" aria-modal="true" aria-labelledby="rmIdentityTitle" hidden>
      <header><div><strong id="rmIdentityTitle">Conta RotaMoto</strong><small data-identity-status>Verificando sua conta…</small></div><button type="button" data-close aria-label="Fechar painel">×</button></header>
      <div class="rm-identity-content">
        <form data-login novalidate><h2>Entrar</h2><label>Email<input name="email" type="email" autocomplete="username" required maxlength="320"></label>
          <label>Senha<input name="password" type="password" autocomplete="current-password" required maxlength="1024"></label>
          <label data-mfa-label hidden>Código de verificação ou recuperação<input name="mfaCode" autocomplete="one-time-code" minlength="6" maxlength="128"></label>
          <label>Código da empresa<input name="companyId" autocomplete="off" spellcheck="false" aria-describedby="companyHelp" required></label>
          <small id="companyHelp">Use o código recebido no convite. O servidor confirma o vínculo da conta.</small>
          <button class="rm-primary" type="submit">Entrar</button><p data-login-error role="alert" aria-live="polite"></p></form>
        <div data-authenticated hidden><div class="rm-account-summary"><b data-user-email></b><span data-email-verification></span><span data-company-name>Empresa ativa</span><span>Código: <code data-company-id></code></span></div>
          <form data-password-change><h2>Senha e acesso</h2><p>Use a senha atual para definir uma nova. Sua sessão neste aparelho continuará ativa; as outras sessões serão encerradas após a confirmação.</p><label>Senha atual<input name="currentPassword" type="password" autocomplete="current-password" required maxlength="1024"></label><label>Nova senha<input name="newPassword" type="password" autocomplete="new-password" required minlength="12" maxlength="1024"></label><label>Repita a nova senha<input name="confirmPassword" type="password" autocomplete="new-password" required minlength="12" maxlength="1024"></label><button type="submit">Alterar senha</button><p data-password-change-status role="status" aria-live="polite"></p></form>
          <section data-driver-link-required role="status" aria-live="assertive" hidden><h2>Ativação do Motoboy pendente</h2><p>Esta conta está autenticada, mas ainda não possui um vínculo ativo de motorista nesta empresa. Entregas, rotas, localização, comprovantes e ganhos ficam bloqueados até que um administrador conclua o cadastro e o vínculo.</p><p>Se você já foi autorizado em outro restaurante, troque a empresa ativa. Caso contrário, peça ao responsável do restaurante para enviar um convite e associar seu cadastro.</p></section>
          <section data-mfa hidden><h3>Verificação em duas etapas</h3><p data-mfa-status role="status"></p>
            <p data-mfa-start-status role="alert" aria-live="assertive" aria-atomic="true"></p><button type="button" data-mfa-start>Configurar verificação em duas etapas</button><button type="button" class="rm-secondary" data-mfa-replace hidden>Substituir autenticador</button>
          <form data-mfa-replace-verify hidden><p>Para substituir o autenticador, confirme sua senha e um código do autenticador atual. A chave atual nunca é exibida novamente.</p><label>Senha atual<input name="currentPassword" type="password" autocomplete="current-password" required maxlength="1024"></label><label>Código do autenticador atual<input name="currentMfaCode" inputmode="numeric" autocomplete="one-time-code" required minlength="6" maxlength="6"></label><button type="submit">Confirmar identidade</button><button type="button" class="rm-secondary" data-mfa-replace-cancel>Cancelar</button><p data-mfa-replace-status role="alert" aria-live="polite"></p></form>
          <form data-mfa-confirm hidden><p>Escaneie o QR Code ou informe a nova chave no aplicativo autenticador. Confirme com um código do autenticador novo. A chave será exibida apenas durante esta configuração.</p><canvas data-mfa-qr width="208" height="208" role="img" aria-label="QR Code para configurar autenticação em duas etapas"></canvas><label>Nova chave de configuração<input data-mfa-secret readonly autocomplete="off"></label><label>Código de confirmação<input name="code" inputmode="numeric" autocomplete="one-time-code" required minlength="6" maxlength="6"></label><button type="submit">Confirmar novo autenticador</button><button type="button" class="rm-secondary" data-mfa-cancel>Cancelar configuração</button><p data-mfa-error role="alert"></p></form>
            <section data-recovery-codes hidden><h4>Códigos de recuperação</h4><p>Guarde fora deste aparelho. Cada código só pode ser usado uma vez.</p><pre data-recovery-code-list></pre><button type="button" data-recovery-codes-dismiss>Ocultar códigos</button></section>
            <button type="button" data-mfa-regenerate hidden>Gerar novos códigos de recuperação</button>
          </section>
          <form data-accept-existing><label>Código de convite para sua conta<input name="token" required maxlength="43" autocomplete="off"></label><button type="submit">Aceitar convite</button><p role="status" data-existing-invitation-result></p></form>
          <form data-switch><label>Trocar empresa<input name="companyId" autocomplete="off" spellcheck="false" required></label><button type="submit">Confirmar troca</button><p data-switch-error role="alert"></p></form>
          <button type="button" data-logout class="rm-secondary">Sair</button><p data-account-error role="alert" aria-live="polite"></p>
        </div>
        <details data-recovery><summary>Recuperar acesso</summary><form data-recovery-request><label>Email<input name="email" type="email" autocomplete="email" required maxlength="320"></label><small>O envio depende da configuração segura de email. Se estiver indisponível, esta tela informará antes de confirmar.</small><button type="submit">Solicitar recuperação por email</button><p role="status" data-recovery-status></p></form>
          <form data-recovery-consume><label>Código recebido<input name="token" autocomplete="one-time-code" required maxlength="43"></label><label>Nova senha<input name="password" type="password" autocomplete="new-password" required minlength="12" maxlength="1024"></label><button type="submit">Alterar senha</button><p role="status" data-recovery-result></p></form></details>
        <details data-invitation><summary>Aceitar convite</summary><form data-accept-invitation><label>Código do convite<input name="token" required maxlength="43" autocomplete="off"></label><label>Crie sua senha<input name="password" type="password" required minlength="12" maxlength="1024" autocomplete="new-password"></label><button type="submit">Aceitar convite</button><p role="status" data-invitation-result></p></form></details>
        <section data-admin hidden><h2>Administração da empresa</h2><p data-admin-error role="alert" aria-live="polite"></p><button type="button" data-refresh-admin>Atualizar usuários e perfis</button>
          <form data-invite><h3>Convidar usuário</h3><label>Email<input name="email" type="email" required maxlength="320"></label><label>Perfil<select name="roleId" required></select></label><button type="submit">Enviar convite</button><p role="status" data-invite-result></p></form>
          <section data-integrations hidden><h3>Integrações disponíveis</h3><div></div></section><div data-members aria-live="polite"></div><p data-members-note role="status" hidden>Seu perfil não permite consultar os usuários desta empresa.</p><section data-roles-list><h3>Perfis existentes</h3></section><form data-create-role><h3>Novo perfil</h3><label>Identificador<input name="key" required pattern="[a-z][a-z0-9_-]{1,63}" maxlength="64"></label><label>Nome<input name="name" required maxlength="100"></label><fieldset><legend>Permissões</legend><div data-permissions></div></fieldset><button type="submit">Criar perfil</button><p role="status" data-role-result></p></form>
        </section>
        <button type="button" data-offline class="rm-offline">Continuar somente com dados locais</button>
        <p class="rm-privacy">Em produção, sua senha e seus códigos são enviados ao servidor por uma conexão segura. Eles não ficam salvos neste aparelho.</p>
      </div>
    </section>`;
  document.body.append(host);
  const $ = (selector, root = host) => root.querySelector(selector);
  const panel = $('#rmIdentityPanel');
  const trigger = $('.rm-account-trigger');
  const applicationRoot = () => document.querySelector('#app') || document.querySelector('.app');
  let mfaLocked = false;
  let driverLinkRequired = false;
  const appKind = document.currentScript?.dataset.app || 'restaurante';
  function updateTriggerLabel() {
    trigger.textContent = offlineMode ? 'Dados locais' : 'Conta';
    trigger.setAttribute('aria-label', offlineMode ? 'Abrir conta; modo local, sem sessão autenticada' : 'Abrir conta e acesso');
    trigger.title = offlineMode ? 'Modo local: sem sessão autenticada' : 'Abrir conta e acesso';
  }
  if (appKind !== 'restaurante') $('[data-admin]').remove();
  function message(error) { return codeMessages[error?.code] || (error?.network ? codeMessages.NETWORK : 'Não foi possível concluir. Revise os dados e tente novamente.'); }
  async function syncAfterAuthentication() {
    if (mfaLocked || driverLinkRequired) return;
    try {
      await window.RotaMotoSync?.restoreSession?.({ apiBase: API });
      await window.RotaMotoSync?.syncNow?.({ apiBase: API });
    } catch (_) { /* a falha de rede mantém a sessão e os dados locais utilizáveis */ }
  }
  async function request(path, options = {}, retried = false) {
    const method = options.method || 'GET';
    const headers = { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(csrf && method !== 'GET' ? { 'X-CSRF-Token': csrf } : {}), ...(options.headers || {}) };
    let response;
    try { response = await fetch(`${API}${path}`, { credentials: 'include', cache: 'no-store', ...options, headers }); }
    catch (_) { const error = new Error('NETWORK'); error.network = true; throw error; }
    let body = {}; try { body = await response.json(); } catch (_) {}
    if (response.status === 401) expireSession();
    if (!response.ok && response.status === 403 && body.error?.code === 'CSRF_INVALID' && method !== 'GET' && !retried) {
      const session = await restore(); if (session) return request(path, options, true);
    }
    if (!response.ok) { const error = new Error(body.error?.code || 'REQUEST_FAILED'); error.code = body.error?.code; error.status = response.status; throw error; }
    return body;
  }
  let previousFocus = null;
  function placeTrigger() {
    const app = applicationRoot();
    const anchor = current || offlineMode ? app?.querySelector('.top') : null;
    const parent = anchor || host;
    if (trigger.parentElement !== parent) parent.append(trigger);
    trigger.classList.toggle('rm-account-trigger--inline', Boolean(anchor));
  }
  function visibleControls() {
    return [...panel.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),summary,[href],[tabindex]:not([tabindex="-1"])')]
      .filter(element => !element.closest('[hidden]') && element.getClientRects().length > 0);
  }
  function setOpen(open) {
    if (mfaLocked || driverLinkRequired) open = true;
    if (open && panel.hidden) previousFocus = document.activeElement;
    panel.hidden = !open;
    trigger.setAttribute('aria-expanded', String(open));
    const app = applicationRoot();
    const gated = host.dataset.gated === 'true';
    if (app) { app.inert = open || gated; app.setAttribute('aria-hidden', String(open || gated)); }
    if (open) (visibleControls()[0] || panel).focus();
    else if (previousFocus?.isConnected && !panel.contains(previousFocus) && !previousFocus.closest('[inert]')) previousFocus.focus();
    else if (!gated) trigger.focus();
  }
  panel.tabIndex = -1;
  panel.addEventListener('keydown', event => {
    if (event.key === 'Escape') { if (mfaLocked || driverLinkRequired) { event.preventDefault(); event.stopPropagation(); return; } if (current || offlineMode) { event.preventDefault(); setOpen(false); } return; }
    if (event.key !== 'Tab') return;
    const controls = visibleControls();
    if (!controls.length) { event.preventDefault(); panel.focus(); return; }
    if (event.shiftKey && document.activeElement === controls[0]) { event.preventDefault(); controls.at(-1).focus(); }
    else if (!event.shiftKey && document.activeElement === controls.at(-1)) { event.preventDefault(); controls[0].focus(); }
  });
  function setStatus(text) { $('[data-identity-status]').textContent = text; }
  function setBusy(form, busy) { form.querySelectorAll('button').forEach(button => { button.disabled = busy; }); }
  function clearSensitiveAccountState() {
    $('[data-password-change]')?.reset();
    const replacementForm = $('[data-mfa-replace-verify]');
    if (replacementForm) { replacementForm.reset(); replacementForm.hidden = true; }
    const enrollmentForm = $('[data-mfa-confirm]');
    if (enrollmentForm) { enrollmentForm.reset(); enrollmentForm.hidden = true; }
    clearMfaEnrollment();
    const recoveryCodes = $('[data-recovery-codes]');
    if (recoveryCodes) { $('[data-recovery-code-list]').textContent = ''; recoveryCodes.hidden = true; }
  }
  function showSession(session) {
    if (!session) clearSensitiveAccountState();
    current = session;
    if (session) { offlineMode = false; writeLocalMode(false); }
    else offlineMode = readLocalMode();
    $('[data-login]').hidden = Boolean(session); $('[data-authenticated]').hidden = !session;
    $('[data-offline]').hidden = Boolean(session); $('[data-recovery]').hidden = Boolean(session);
    $('[data-invitation]').hidden = Boolean(session);
    const inviteForm = $('[data-invite]');
    const membersList = $('[data-members]');
    const membersNote = $('[data-members-note]');
    const adminPanel = $('[data-admin]');
    if (inviteForm) inviteForm.hidden = !session?.permissions?.includes('members.invite');
    if (membersList) membersList.hidden = !session?.permissions?.includes('members.read');
    if (membersNote) membersNote.hidden = Boolean(session?.permissions?.includes('members.read'));
    mfaLocked = Boolean(session && (session.mfaEnrollmentRequired || (session.mfaRequired && !session.mfaVerified)));
    driverLinkRequired = Boolean(session && appKind === 'motoboy' && !session.driverId);
    $('[data-driver-link-required]').hidden = !driverLinkRequired;
    const appRoot = applicationRoot();
    if (appRoot) { appRoot.inert = mfaLocked || driverLinkRequired || (!session && !offlineMode); appRoot.setAttribute('aria-hidden', String(mfaLocked || driverLinkRequired || (!session && !offlineMode))); }
    document.body.dataset.mfaLocked = String(mfaLocked);
    document.body.dataset.driverLinkRequired = String(driverLinkRequired);
    host.dataset.mfaLocked = String(mfaLocked);
    host.dataset.driverLinkRequired = String(driverLinkRequired);
    host.dataset.gated = String(!session && !offlineMode);
    if (adminPanel) adminPanel.hidden = mfaLocked || !(session && appKind === 'restaurante' && session.permissions?.includes('company.manage'));
    $('[data-close]').hidden = mfaLocked || driverLinkRequired;
    $('[data-accept-existing]').hidden = mfaLocked || driverLinkRequired;
    $('[data-switch]').hidden = mfaLocked;
    $('[data-offline]').hidden = mfaLocked || Boolean(session);
    $('[data-recovery]').hidden = mfaLocked || Boolean(session);
    $('[data-invitation]').hidden = mfaLocked || Boolean(session);
    trigger.hidden = mfaLocked || driverLinkRequired; placeTrigger(); updateTriggerLabel();
    if (session) {
      $('[data-user-email]').textContent = session.email;
      $('[data-company-id]').textContent = session.activeCompanyId;
      $('[data-email-verification]').textContent=session.emailVerified?'Email confirmado':'Email ainda não confirmado';
      try { localStorage.setItem('rotaMoto.activeCompanyHint', session.activeCompanyId); } catch (_) {}
      const mfaBox=$('[data-mfa]');mfaBox.hidden=false;
      $('[data-mfa-status]').textContent=session.mfaEnrollmentRequired?'Acesso limitado até confirmar o autenticador.':session.mfaConfigured?'Verificação em duas etapas configurada. A chave não pode ser consultada novamente.':'Ative a verificação em duas etapas para adicionar uma proteção à sua conta.';
      $('[data-mfa-start]').hidden=Boolean(session.mfaConfigured&&!session.mfaEnrollmentRequired);
      $('[data-mfa-replace]').hidden=!(session.mfaConfigured&&session.mfaVerified&&!session.mfaEnrollmentRequired);
      $('[data-mfa-regenerate]').hidden=!(session.mfaConfigured&&session.mfaVerified&&session.permissions?.includes('company.manage'));
      setStatus(mfaLocked?'Acesso bloqueado · configure e confirme a verificação em duas etapas':driverLinkRequired?'Conta autenticada · vínculo de motoboy necessário':'Sessão ativa');
      $('[data-login-error]').textContent = '';
      if (!mfaLocked && adminPanel && !adminPanel.hidden) loadAdmin().catch(error => { $('[data-admin-error]').textContent = message(error); });
    } else {
      setStatus(offlineMode ? 'Sem conta do servidor · dados deste aparelho' : navigator.onLine === false ? 'Sem conexão · usando dados deste aparelho' : 'Entre para acessar sua conta.');
    }
  }
  function expireSession() {
    if (!current) return;
    csrf = null; current = null; offlineMode = false; writeLocalMode(false);
    Promise.resolve(window.RotaMotoSync?.clearSession?.()).catch(() => {});
    showSession(null); setOpen(true);
    $('[data-login-error]').textContent = 'Sua sessão expirou ou deixou de estar válida. Entre novamente.';
    setStatus('Sessão expirada. Entre novamente.');
  }
  async function restore() {
    const readVersion = sessionReadGuard.capture();
    const hadAuthenticatedSession = Boolean(current);
    try {
      const session = await request('/identity/session');
      if (!sessionReadGuard.isCurrent(readVersion)) return current;
      if (typeof session.csrfToken !== 'string') throw Object.assign(new Error(), { code: 'UNAUTHENTICATED' });
      if (appKind === 'motoboy' && session.driverId && session.mfaVerified && !session.mfaEnrollmentRequired) {
        try {
          await request(`/motoboy/domain/drivers/${encodeURIComponent(session.driverId)}`);
          session.driverLinkInactive = false;
        } catch (error) {
          if (error.status === 401) throw error;
          session.driverId = null;
          session.driverLinkInactive = true;
          driverLinkMessage = ['DRIVER_LINK_REQUIRED', 'FORBIDDEN', 'NOT_FOUND'].includes(error.code)
            ? 'Sua conta está autenticada, mas o vínculo de motoboy não está ativo ou autorizado nesta empresa. Peça ao administrador para revisar seu cadastro e suas permissões.'
            : 'Não foi possível confirmar seu vínculo de motoboy com o servidor. O acesso operacional ficará bloqueado até a verificação funcionar.';
        }
      }
      csrf = session.csrfToken; showSession(session); return session;
    } catch (error) {
      if (!sessionReadGuard.isCurrent(readVersion)) return current;
      csrf = null; current = null; showSession(null);
      if (error.status === 401) $('[data-login-error]').textContent = window.RotaMotoSessionGuard.sessionRestoreErrorMessage(error, hadAuthenticatedSession, message);
      return null;
    }
  }
  function hintedCompany() { try { return localStorage.getItem('rotaMoto.activeCompanyHint') || ''; } catch (_) { return ''; } }
  function applyMailAction(){let params;try{params=new URLSearchParams(location.hash.slice(1))}catch(_){return}const action=params.get('action'),token=params.get('token');if(!token||token.length>43)return;if(action==='password_recovery'){$('[data-recovery-consume] [name=token]').value=token;$('[data-recovery]').open=true;setOpen(true)}else if(['owner_invitation','membership_invitation'].includes(action)){invitationKind=action;$('[data-accept-invitation] [name=token]').value=token;$('[data-invitation]').open=true;setOpen(true)}if(action==='password_recovery'||['owner_invitation','membership_invitation'].includes(action))history.replaceState(null,'',location.pathname+location.search)}
  applyMailAction();
  function renderMfaQr(uri){const canvas=$('[data-mfa-qr]'),context=canvas?.getContext('2d'),encoder=window.RotaMotoQRCode;if(!canvas||!context||typeof encoder!=='function')throw new Error('QR local indisponível. Use a chave manual.');const code=new encoder(0,window.RotaMotoQRErrorCorrectLevel?.M??0);code.addData(uri);code.make();const modules=code.getModuleCount(),scale=Math.floor(canvas.width/(modules+8)),offset=Math.floor((canvas.width-modules*scale)/2);context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);context.fillStyle='#111';for(let row=0;row<modules;row++)for(let column=0;column<modules;column++)if(code.isDark(row,column))context.fillRect(offset+column*scale,offset+row*scale,scale,scale)}
  function clearMfaEnrollment(){const canvas=$('[data-mfa-qr]');canvas?.getContext('2d')?.clearRect(0,0,canvas.width,canvas.height);$('[data-mfa-secret]').value=''}
  async function startMfaEnrollment(button,credentials={}){const feedback=$('[data-mfa-start-status]');if(mfaStarting)return false;mfaStarting=true;host.querySelectorAll('[data-mfa-start],[data-mfa-replace]').forEach(control=>{control.disabled=true;control.setAttribute('aria-busy','true')});feedback.textContent='';$('[data-mfa-error]').textContent='';$('[data-mfa-status]').textContent='Preparando a configuração…';try{const result=await request('/identity/mfa/enrollment',{method:'POST',body:JSON.stringify(credentials)});if(typeof result?.secret!=='string'||!result.secret||typeof result?.otpauthUri!=='string'||!result.otpauthUri.startsWith('otpauth://totp/'))throw Object.assign(new Error(),{code:'MFA_ENROLLMENT_INVALID_RESPONSE'});$('[data-mfa-secret]').value=result.secret;$('[data-mfa-start]').hidden=true;$('[data-mfa-replace]').hidden=true;$('[data-mfa-replace-verify]').hidden=true;const form=$('[data-mfa-confirm]');form.hidden=false;try{renderMfaQr(result.otpauthUri);$('[data-mfa-status]').textContent='Escaneie o QR Code ou use a nova chave manual. Confirme com um código do autenticador novo.'}catch(_){$('[data-mfa-status]').textContent='O QR Code não pôde ser exibido neste aparelho. Use a nova chave manual abaixo.';feedback.textContent='QR Code indisponível; a chave manual continua disponível.'}form.querySelector('[name=code]').focus();return true}catch(error){feedback.textContent=error?.code==='MFA_ENROLLMENT_INVALID_RESPONSE'?'O servidor respondeu de forma inesperada. Atualize a página e tente novamente.':message(error);$('[data-mfa-status]').textContent='Não foi possível iniciar a verificação em duas etapas.';return false}finally{mfaStarting=false;host.querySelectorAll('[data-mfa-start],[data-mfa-replace]').forEach(control=>{control.disabled=false;control.removeAttribute('aria-busy')})}}
  $('[data-mfa-start]').addEventListener('click',event=>startMfaEnrollment(event.currentTarget));
  $('[data-mfa-replace]').addEventListener('click',()=>{const form=$('[data-mfa-replace-verify]');form.hidden=false;$('[data-mfa-replace-status]').textContent='';form.elements.currentPassword.focus()});
  $('[data-mfa-replace-cancel]').addEventListener('click',()=>{const form=$('[data-mfa-replace-verify]');form.reset();form.hidden=true;$('[data-mfa-replace-status]').textContent=''});
  $('[data-mfa-replace-verify]').addEventListener('submit',async event=>{event.preventDefault();const form=event.currentTarget;if(mfaStarting||form.dataset.saving==='true'||!form.reportValidity())return;form.dataset.saving='true';setBusy(form,true);$('[data-mfa-replace-status]').textContent='';try{const started=await startMfaEnrollment(form.querySelector('[type=submit]'),{currentPassword:form.elements.currentPassword.value,currentMfaCode:form.elements.currentMfaCode.value});if(started){form.reset();form.hidden=true}else $('[data-mfa-replace-status]').textContent=$('[data-mfa-start-status]').textContent}finally{delete form.dataset.saving;setBusy(form,false)}});
  $('[data-mfa-cancel]').addEventListener('click',async event=>{const button=event.currentTarget;if(mfaStarting||working)return;mfaStarting=true;button.disabled=true;try{const result=await request('/identity/mfa/enrollment/cancel',{method:'POST',body:'{}'});if(result.cancelled!==true&&result.cancelled!==false)throw Object.assign(new Error(),{code:'MFA_ENROLLMENT_INVALID_RESPONSE'});invalidateSessionReads();clearMfaEnrollment();$('[data-mfa-confirm]').reset();$('[data-mfa-confirm]').hidden=true;$('[data-mfa-start-status]').textContent='';await restore();$('[data-mfa-status]').textContent=result.cancelled?(current?.mfaConfigured?'Configuração cancelada. O autenticador atual continua ativo.':'Configuração cancelada.'):'Não havia uma configuração pendente para cancelar.'}catch(error){$('[data-mfa-start-status]').textContent=message(error)}finally{mfaStarting=false;button.disabled=false}});
  $('[data-mfa-confirm]').addEventListener('submit',async event=>{event.preventDefault();const form=event.currentTarget;if(!form.reportValidity()||working)return;working=true;setBusy(form,true);try{const result=await request('/identity/mfa/enrollment/confirm',{method:'POST',body:JSON.stringify({code:form.elements.code.value})});invalidateSessionReads();clearMfaEnrollment();form.hidden=true;$('[data-recovery-code-list]').textContent=result.recoveryCodes.join('\n');$('[data-recovery-codes]').hidden=false;await restore();$('[data-mfa-status]').textContent='Verificação em duas etapas confirmada. Guarde os novos códigos de recuperação; a chave não poderá ser consultada novamente.'}catch(error){form.elements.code.value='';$('[data-mfa-error]').textContent=message(error)}finally{working=false;setBusy(form,false)}});
  $('[data-recovery-codes-dismiss]').addEventListener('click',()=>{$('[data-recovery-code-list]').textContent='';$('[data-recovery-codes]').hidden=true});
  $('[data-mfa-regenerate]').addEventListener('click',async event=>{const button=event.currentTarget;if(working)return;working=true;button.disabled=true;try{const result=await request('/identity/mfa/recovery-codes',{method:'POST',body:'{}'});$('[data-recovery-code-list]').textContent=result.recoveryCodes.join('\n');$('[data-recovery-codes]').hidden=false}catch(error){$('[data-mfa-error]').textContent=message(error)}finally{working=false;button.disabled=false}});
  $('[data-password-change]').addEventListener('submit',async event=>{event.preventDefault();const form=event.currentTarget;if(form.dataset.saving==='true')return;const newPassword=form.elements.newPassword.value,confirmation=form.elements.confirmPassword;confirmation.setCustomValidity(confirmation.value===newPassword?'':'As duas novas senhas precisam ser iguais.');if(!form.reportValidity())return;confirmation.setCustomValidity('');form.dataset.saving='true';setBusy(form,true);const feedback=$('[data-password-change-status]');feedback.textContent='';try{const result=await request('/identity/password/change',{method:'POST',body:JSON.stringify({currentPassword:form.elements.currentPassword.value,newPassword})});if(result?.changed!==true)throw Object.assign(new Error(),{code:'INVALID_RESPONSE'});form.reset();feedback.textContent='Senha atualizada. As outras sessões foram encerradas.'}catch(error){feedback.textContent=message(error)}finally{delete form.dataset.saving;setBusy(form,false)}});
  $('[data-login] [name=companyId]').value = hintedCompany();
  $('.rm-account-trigger').addEventListener('click', () => setOpen(panel.hidden));
  $('[data-close]').addEventListener('click', () => { if (current || offlineMode) setOpen(false); });
  $('[data-login]').addEventListener('submit', async event => {
    event.preventDefault(); const form = event.currentTarget; if (working || !form.reportValidity()) return;
    invalidateSessionReads();
    working = true; setBusy(form, true); $('[data-login-error]').textContent = ''; setStatus('Autenticando…');
    const data = new FormData(form); const password = data.get('password');
    try {
      const body = { email: String(data.get('email')).trim(), password: String(password), ...(data.get('companyId') ? { companyId: String(data.get('companyId')).trim() } : {}), ...(data.get('mfaCode') ? { mfaCode: String(data.get('mfaCode')).trim() } : {}) };
      const result = await request('/identity/login', { method: 'POST', body: JSON.stringify(body) });
      invalidateSessionReads();
      csrf = result.csrfToken; form.elements.password.value = ''; form.elements.mfaCode.value = ''; $('[data-mfa-label]').hidden = true;
      const session = await restore();
      if (!session) throw Object.assign(new Error(), { code: 'UNAUTHENTICATED' });
      if(session.mfaEnrollmentRequired){setOpen(true);$('[data-mfa-start]').focus()}else{await syncAfterAuthentication();setOpen(false)}
    } catch (error) { if (error.code === 'MFA_REQUIRED') { $('[data-mfa-label]').hidden = false; form.elements.mfaCode.focus(); } else { form.elements.password.value = ''; form.elements.mfaCode.value = ''; $('[data-mfa-label]').hidden = true; } $('[data-login-error]').textContent = message(error); setStatus('Não foi possível autenticar'); }
    finally { working = false; setBusy(form, false); }
  });
  $('[data-offline]').addEventListener('click', () => { invalidateSessionReads(); offlineMode = true; writeLocalMode(true); updateTriggerLabel(); const appRoot = applicationRoot(); if (appRoot) { appRoot.inert = false; appRoot.setAttribute('aria-hidden', 'false'); } host.dataset.gated = 'false'; setStatus('Sem conta do servidor · dados deste aparelho'); setOpen(false); });
  $('[data-switch]').addEventListener('submit', async event => {
    event.preventDefault(); const form = event.currentTarget; if (working || !form.reportValidity()) return;
    invalidateSessionReads();
    working = true; setBusy(form, true); $('[data-switch-error]').textContent = '';
    try { await request('/identity/tenant', { method: 'POST', body: JSON.stringify({ companyId: form.elements.companyId.value.trim() }) }); invalidateSessionReads(); await restore(); await syncAfterAuthentication(); }
    catch (error) { $('[data-switch-error]').textContent = message(error); }
    finally { working = false; setBusy(form, false); }
  });
  $('[data-logout]').addEventListener('click', async () => {
    if (working) return; working = true;
    invalidateSessionReads();
    try { await request('/identity/logout', { method: 'POST', body: '{}' }); invalidateSessionReads(); csrf = null; current = null; await window.RotaMotoSync?.clearSession?.().catch(() => {}); showSession(null); setOpen(true); }
    catch (error) { $('[data-account-error]').textContent = message(error); }
    finally { working = false; }
  });
  $('[data-recovery-request]').addEventListener('submit', async event => {
    event.preventDefault(); const form = event.currentTarget; if (!form.reportValidity()) return;
    const email = form.elements.email.value.trim(); setBusy(form, true);
    try { await request('/identity/recovery', { method: 'POST', body: JSON.stringify({ email }) }); $('[data-recovery-status]').textContent = 'Se a conta puder ser recuperada, as instruções serão entregues ao email cadastrado.'; }
    catch (error) { $('[data-recovery-status]').textContent = message(error); }
    finally { setBusy(form, false); }
  });
  $('[data-recovery-consume]').addEventListener('submit', async event => {
    event.preventDefault(); const form = event.currentTarget; if (!form.reportValidity()) return;
    setBusy(form, true); const password = form.elements.password.value;
    try { await request('/identity/recovery/consume', { method: 'POST', body: JSON.stringify({ token: form.elements.token.value.trim(), password }) }); form.reset(); $('[data-recovery-result]').textContent = 'Senha alterada. Entre novamente.'; }
    catch (error) { form.elements.password.value = ''; $('[data-recovery-result]').textContent = message(error); }
    finally { setBusy(form, false); }
  });
  $('[data-accept-invitation]').addEventListener('submit', async event => {
    event.preventDefault(); const form = event.currentTarget; if (!form.reportValidity()) return;
    setBusy(form, true); const password = form.elements.password.value;
    try { const result = await request(invitationKind==='owner_invitation'?'/identity/invitations/accept':'/identity/membership-invitations/accept', { method: 'POST', body: JSON.stringify({ token: form.elements.token.value.trim(), password }) });
      form.reset(); try { localStorage.setItem('rotaMoto.activeCompanyHint', result.companyId); } catch (_) {} $('[data-invitation-result]').textContent = 'Convite aceito. Agora entre com seu email e senha.'; $('[data-login] [name=companyId]').value = result.companyId; }
    catch (error) { form.elements.password.value = ''; $('[data-invitation-result]').textContent = message(error); }
    finally { setBusy(form, false); }
  });
  $('[data-accept-existing]').addEventListener('submit', async event => {
    event.preventDefault(); const form = event.currentTarget; if (!form.reportValidity()) return; setBusy(form, true);
    try { const result = await request('/identity/membership-invitations/accept-authenticated', { method: 'POST', body: JSON.stringify({ token: form.elements.token.value.trim() }) });
      form.reset(); $('[data-existing-invitation-result]').textContent = `Convite aceito para a empresa ${result.companyId}. Confirme a troca para ativar o vínculo.`; $('[data-switch] [name=companyId]').value = result.companyId; }
    catch (error) { $('[data-existing-invitation-result]').textContent = message(error); } finally { setBusy(form, false); }
  });
  async function loadAdmin() {
    const canReadMembers = current.permissions.includes('members.read');
    const [company, members, roles, permissionResult, integrations] = await Promise.all([
      request('/admin/company'), canReadMembers ? request('/admin/memberships?limit=100') : Promise.resolve({ members: [] }), request('/admin/roles'), request('/admin/permissions'),
      current.permissions.includes('integrations.manage') ? request('/admin/integrations') : Promise.resolve(null)
    ]);
    $('[data-company-name]').textContent = company.name;
    const integrationBox = $('[data-integrations]'); integrationBox.hidden = !integrations;
    if (integrations) { const list = integrationBox.querySelector('div'); list.replaceChildren(); integrations.integrations.forEach(item => { const row = document.createElement('p'); row.textContent = `${item.provider} · ${item.status}${item.externalAccount ? ` · ${item.externalAccount.linkStatus}` : ''}`; list.append(row); }); }
    const roleSelect = $('[data-invite] select'); roleSelect.replaceChildren();
    const assignableRoles = roles.roles.filter(role => role.permissions.every(permission => current.permissions.includes(permission)));
    assignableRoles.forEach(role => { const option = document.createElement('option'); option.value = role.id; option.textContent = role.name; roleSelect.append(option); });
    const permissionBox = $('[data-permissions]'); permissionBox.replaceChildren();
    const grantablePermissions = permissionResult.permissions.filter(permission => current.permissions.includes(permission.key));
    grantablePermissions.forEach(permission => { const label = document.createElement('label'); const input = document.createElement('input'); input.type = 'checkbox'; input.value = permission.key; label.append(input, document.createTextNode(` ${permission.key}`)); permissionBox.append(label); });
    const roleList = $('[data-roles-list]'); roleList.replaceChildren();
    const roleHeading = document.createElement('h3'); roleHeading.textContent = 'Perfis existentes'; roleList.append(roleHeading);
    roles.roles.forEach(role => {
      const card = document.createElement('form'); card.className = 'rm-member';
      const heading = document.createElement('strong'); heading.textContent = `${role.name} · ${role.key}`; card.append(heading);
      if (role.key === 'owner' || role.systemTemplate) { const note = document.createElement('span'); note.textContent = 'Perfil de sistema protegido.'; card.append(note); roleList.append(card); return; }
      if (role.id === current.activeRoleId) { const note = document.createElement('span'); note.textContent = 'Perfil atualmente associado à sua sessão; não pode ser alterado por você.'; card.append(note); roleList.append(card); return; }
      if (!role.permissions.every(permission => current.permissions.includes(permission))) { const note = document.createElement('span'); note.textContent = 'Este perfil excede suas permissões; somente um perfil de nível suficiente pode alterá-lo.'; card.append(note); roleList.append(card); return; }
      const nameLabel = document.createElement('label'); nameLabel.textContent = 'Nome do perfil'; const nameInput = document.createElement('input'); nameInput.name = 'name'; nameInput.required = true; nameInput.maxLength = 100; nameInput.value = role.name; nameLabel.append(nameInput); card.append(nameLabel);
      const fieldset = document.createElement('fieldset'); const legend = document.createElement('legend'); legend.textContent = 'Permissões'; fieldset.append(legend);
      const checks = document.createElement('div'); checks.className = 'rm-role-permissions';
      grantablePermissions.forEach(permission => { const label = document.createElement('label'); const input = document.createElement('input'); input.type = 'checkbox'; input.value = permission.key; input.checked = role.permissions.includes(permission.key); label.append(input, document.createTextNode(` ${permission.key}`)); checks.append(label); });
      fieldset.append(checks); card.append(fieldset);
      const save = document.createElement('button'); save.type = 'submit'; save.textContent = 'Salvar perfil'; const feedback = document.createElement('p'); feedback.setAttribute('role', 'status'); card.append(save, feedback);
      card.addEventListener('submit', async event => { event.preventDefault(); if (!card.reportValidity()) return; save.disabled = true;
        const permissions = [...checks.querySelectorAll('input:checked')].map(input => input.value);
        try { await request(`/admin/roles/${role.id}`, { method: 'PATCH', body: JSON.stringify({ name: nameInput.value.trim(), permissions }) }); feedback.textContent = 'Perfil atualizado.'; await loadAdmin(); }
        catch (error) { feedback.textContent = message(error); } finally { save.disabled = false; }
      }); roleList.append(card);
    });
    const list = $('[data-members]'); list.replaceChildren();
    members.members.forEach(member => {
      const card = document.createElement('article'); card.className = 'rm-member';
      const title = document.createElement('strong'); title.textContent = member.email; card.append(title);
      const meta = document.createElement('span'); meta.textContent = `${member.roleName} · ${member.status}${member.disabled ? ' · conta desativada' : ''}`; card.append(meta);
      if (member.userId !== current.userId) {
        const currentRole = roles.roles.find(role => role.id === member.roleId);
        const canReassignCurrent = currentRole?.permissions.every(permission => current.permissions.includes(permission)) ?? false;
        if (canReassignCurrent) {
        const select = document.createElement('select'); select.setAttribute('aria-label', `Perfil de ${member.email}`);
        roles.roles.filter(role => role.id === member.roleId || role.permissions.every(permission => current.permissions.includes(permission)))
          .forEach(role => { const option = document.createElement('option'); option.value = role.id; option.textContent = role.name; option.selected = role.id === member.roleId; select.append(option); });
        const save = document.createElement('button'); save.type = 'button'; save.textContent = 'Salvar perfil';
        save.addEventListener('click', async () => { save.disabled = true; try { await request(`/admin/memberships/${member.membershipId}`, { method: 'PATCH', body: JSON.stringify({ roleId: select.value }) }); await loadAdmin(); } catch (error) { $('[data-admin-error]').textContent = message(error); } finally { save.disabled = false; } });
        card.append(select, save);
        }
        if (member.status === 'active' || member.status === 'suspended') { const stateButton = document.createElement('button'); stateButton.type = 'button'; stateButton.className = 'rm-secondary'; stateButton.textContent = member.status === 'active' ? 'Suspender' : 'Reativar';
          stateButton.addEventListener('click', async () => { if (member.status === 'active') { const confirmation=await window.RotaMotoDialog.confirm({title:'Suspender acesso?',message:`O acesso de ${member.email} será suspenso.`,danger:true,confirmLabel:'Suspender acesso'});if(!confirmation?.confirmed)return; } stateButton.disabled = true; try { await request(`/admin/memberships/${member.membershipId}`, { method: 'PATCH', body: JSON.stringify({ status: member.status === 'active' ? 'suspended' : 'active' }) }); await loadAdmin(); } catch (error) { $('[data-admin-error]').textContent = message(error); } finally { stateButton.disabled = false; } }); card.append(stateButton); }
      }
      list.append(card);
    });
  }
  $('[data-refresh-admin]')?.addEventListener('click', () => loadAdmin().catch(error => { $('[data-admin-error]').textContent = message(error); }));
  $('[data-invite]')?.addEventListener('submit', async event => { event.preventDefault(); const form = event.currentTarget; if (!form.reportValidity()) return; setBusy(form, true);
    try { await request('/admin/invitations', { method: 'POST', body: JSON.stringify({ email: form.elements.email.value.trim(), roleId: form.elements.roleId.value }) }); form.reset(); $('[data-invite-result]').textContent = 'Convite enviado.'; await loadAdmin(); }
    catch (error) { $('[data-invite-result]').textContent = message(error); } finally { setBusy(form, false); }
  });
  $('[data-create-role]')?.addEventListener('submit', async event => { event.preventDefault(); const form = event.currentTarget; if (!form.reportValidity()) return; setBusy(form, true);
    try { const permissions = [...form.querySelectorAll('[data-permissions] input:checked')].map(input => input.value); await request('/admin/roles', { method: 'POST', body: JSON.stringify({ key: form.elements.key.value.trim(), name: form.elements.name.value.trim(), permissions }) }); form.reset(); $('[data-role-result]').textContent = 'Perfil criado.'; await loadAdmin(); }
    catch (error) { $('[data-role-result]').textContent = message(error); } finally { setBusy(form, false); }
  });
  window.addEventListener('online', async () => { if (!current && !offlineMode) { const session = await restore(); if (session) await syncAfterAuthentication(); } else if (current) await syncAfterAuthentication(); });
  window.addEventListener('rotamoto:session-expired', expireSession);
  const initialAppRoot = applicationRoot(); if (initialAppRoot) { initialAppRoot.inert = true; initialAppRoot.setAttribute('aria-hidden', 'true'); }
  host.dataset.gated = String(!offlineMode); trigger.hidden = false; updateTriggerLabel(); setOpen(!offlineMode); restore().then(async session => { if (session) { if (mfaLocked || driverLinkRequired) setOpen(true); else { setOpen(false); await syncAfterAuthentication(); } } });
  const appRoot = applicationRoot();
  if (appRoot) new MutationObserver(placeTrigger).observe(appRoot, { childList: true, subtree: true });
  window.RotaMotoIdentity = Object.freeze({ restore, getSession: () => current, isOfflineMode: () => offlineMode });
})();
