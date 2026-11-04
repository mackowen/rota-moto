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
          <button class="rm-primary" type="submit">Entrar</button><p data-login-error role="alert" aria-live="polite"></p></form>
        <section data-login-context hidden><h2>Onde deseja continuar?</h2><p>Escolha uma empresa autorizada para esta conta. O servidor confirma a escolha.</p><form data-login-context-form><label>Empresa<select name="context" required></select></label><button class="rm-primary" type="submit">Continuar</button><p data-login-context-error role="alert"></p></form><button type="button" data-login-context-cancel>Cancelar e sair</button></section>
        <section data-platform-admin-context hidden><h2>Administração RotaMoto</h2><p>Esta conta possui acesso administrativo global. O contexto Motoboy não abrirá dados de empresa automaticamente.</p><button type="button" data-admin-business-context>Selecionar empresa autorizada</button></section>
        <div data-authenticated hidden><div class="rm-account-summary"><b data-user-email></b><span data-email-verification></span><span data-company-name>Empresa ativa</span><span>Código: <code data-company-id></code></span></div>
          <form data-password-change><h2>Senha e acesso</h2><p>Use a senha atual para definir uma nova. Sua sessão neste aparelho continuará ativa; as outras sessões serão encerradas após a confirmação.</p><label>Senha atual<input name="currentPassword" type="password" autocomplete="current-password" required maxlength="1024"></label><label>Nova senha<input name="newPassword" type="password" autocomplete="new-password" required minlength="12" maxlength="1024"></label><label>Repita a nova senha<input name="confirmPassword" type="password" autocomplete="new-password" required minlength="12" maxlength="1024"></label><button type="submit">Alterar senha</button><p data-password-change-status role="status" aria-live="polite"></p></form>
          <section data-driver-link-required role="status" aria-live="assertive" hidden><h2>Ativação do Motoboy pendente</h2><p>Esta conta está autenticada, mas ainda não possui um vínculo ativo de motorista nesta empresa. Entregas, rotas, localização, comprovantes e ganhos ficam bloqueados até que um administrador conclua o cadastro e o vínculo.</p><p>Se você já foi autorizado em outro restaurante, troque a empresa ativa. Caso contrário, peça ao responsável do restaurante para enviar um convite e associar seu cadastro.</p></section>
          <section data-mfa hidden><h3>Verificação em duas etapas</h3><p data-mfa-status role="status"></p>
            <p data-mfa-start-status role="alert" aria-live="assertive" aria-atomic="true"></p><button type="button" data-mfa-start>Configurar verificação em duas etapas</button><button type="button" class="rm-secondary" data-mfa-replace hidden>Substituir autenticador</button>
          <form data-mfa-replace-verify hidden><p>Para substituir o autenticador, confirme sua senha e um código do autenticador atual. A chave atual nunca é exibida novamente.</p><label>Senha atual<input name="currentPassword" type="password" autocomplete="current-password" required maxlength="1024"></label><label>Código do autenticador atual<input name="currentMfaCode" inputmode="numeric" autocomplete="one-time-code" required minlength="6" maxlength="6"></label><button type="submit">Confirmar identidade</button><button type="button" class="rm-secondary" data-mfa-replace-cancel>Cancelar</button><p data-mfa-replace-status role="alert" aria-live="polite"></p></form>
          <form data-mfa-confirm hidden><p>Escaneie o QR Code ou informe a nova chave no aplicativo autenticador. Confirme com um código do autenticador novo. A chave será exibida apenas durante esta configuração.</p><canvas data-mfa-qr width="208" height="208" role="img" aria-label="QR Code para configurar autenticação em duas etapas" hidden></canvas><label>Nova chave de configuração<input data-mfa-secret readonly autocomplete="off"></label><label>Código de confirmação<input name="code" inputmode="numeric" autocomplete="one-time-code" required minlength="6" maxlength="6"></label><button type="submit">Confirmar novo autenticador</button><button type="button" class="rm-secondary" data-mfa-cancel>Cancelar configuração</button><p data-mfa-error role="alert"></p></form>
            <section data-recovery-codes hidden><h4>Códigos de recuperação</h4><p>Guarde fora deste aparelho. Cada código só pode ser usado uma vez.</p><pre data-recovery-code-list></pre><button type="button" data-recovery-codes-dismiss>Ocultar códigos</button></section>
            <button type="button" data-mfa-regenerate hidden>Gerar novos códigos de recuperação</button>
          </section>
          <form data-accept-existing><label>Código de convite para sua conta<input name="token" required maxlength="43" autocomplete="off"></label><button type="submit">Aceitar convite</button><p role="status" data-existing-invitation-result></p></form>
          <form data-switch hidden><label>Ativar outra empresa vinculada<select name="companyId" required><option value="">Escolha uma empresa</option></select></label><button type="submit" disabled>Ativar empresa selecionada</button><p data-switch-error role="alert"></p></form>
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
  const companyAdminSection = $('[data-admin]');
  const authenticatedContent = $('[data-authenticated]');
  const accountPage = document.createElement('section');
  accountPage.id = 'rmAccountSettingsPage';
  accountPage.className = 'rm-account-settings-page';
  accountPage.hidden = true;
  accountPage.innerHTML = `<header class="rm-account-settings-heading"><div><h2 id="rmAccountPageHeading" tabindex="-1">Conta e segurança</h2><p>Gerencie acesso, proteção e vínculos da conta.</p></div><button type="button" data-account-page-close aria-label="Voltar ao aplicativo" hidden>Voltar</button></header>
    <div class="rm-account-settings-grid" data-account-overview>
      <section class="rm-account-identity-summary" aria-labelledby="rmAccountIdentityTitle"><span class="rm-account-setting-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/></svg></span><div class="rm-account-identity-copy"><h3 id="rmAccountIdentityTitle">Minha conta</h3><div class="rm-account-identity-details" data-account-summary-slot></div><p class="rm-account-summary-company" data-account-summary-company>Empresa ativa</p></div></section>
      <section class="rm-account-settings-group" aria-labelledby="rmAccountSecurityTitle"><h3 id="rmAccountSecurityTitle">Segurança</h3><div class="rm-account-settings-list">
        <button type="button" class="rm-account-setting-row" data-account-open="password" aria-haspopup="dialog"><span class="rm-account-setting-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg></span><span class="rm-account-setting-copy"><span class="rm-account-setting-title">Senha e acesso</span><span class="rm-account-setting-state">Alterar senha da conta</span></span><svg class="rm-account-setting-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></button>
        <button type="button" class="rm-account-setting-row" data-account-open="mfa" aria-haspopup="dialog"><span class="rm-account-setting-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3 5 6v5c0 4.5 2.8 8 7 10 4.2-2 7-5.5 7-10V6z"/><path d="m9 12 2 2 4-4"/></svg></span><span class="rm-account-setting-copy"><span class="rm-account-setting-title">Verificação em duas etapas</span><span class="rm-account-setting-state" data-account-mfa-summary>Verificando proteção…</span></span><svg class="rm-account-setting-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></button>
        <button type="button" class="rm-account-setting-row" data-account-open="recovery-codes" aria-haspopup="dialog"><span class="rm-account-setting-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/></svg></span><span class="rm-account-setting-copy"><span class="rm-account-setting-title">Códigos de recuperação</span><span class="rm-account-setting-state">Gerenciar códigos de uso único</span></span><svg class="rm-account-setting-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></button>
      </div></section>
      <section class="rm-account-settings-group" aria-labelledby="rmAccountAccessTitle"><h3 id="rmAccountAccessTitle">Empresas e acesso</h3><div class="rm-account-settings-list">
        <button type="button" class="rm-account-setting-row" data-account-open="companies" aria-haspopup="dialog"><span class="rm-account-setting-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M3 20h18M5 20V7l7-3 7 3v13M9 10h1m4 0h1m-6 4h1m4 0h1M10 20v-4h4v4"/></svg></span><span class="rm-account-setting-copy"><span class="rm-account-setting-title">Empresas vinculadas</span><span class="rm-account-setting-state">Gerenciar empresas da conta</span></span><svg class="rm-account-setting-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></button>
        <button type="button" class="rm-account-setting-row" data-account-open="invitation" aria-haspopup="dialog"><span class="rm-account-setting-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6M12 3v8m-4-4h8"/></svg></span><span class="rm-account-setting-copy"><span class="rm-account-setting-title">Convites</span><span class="rm-account-setting-state">Inserir código de convite</span></span><svg class="rm-account-setting-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></button>
      </div></section>
      <section class="rm-account-settings-group rm-account-settings-group--session" aria-label="Sessão atual"><div class="rm-account-settings-list"><button type="button" class="rm-account-setting-row rm-account-setting-row--session" data-account-open="logout" aria-haspopup="dialog"><span class="rm-account-setting-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M10 4H5v16h5M14 8l4 4-4 4m4-4H9"/></svg></span><span class="rm-account-setting-copy"><span class="rm-account-setting-title">Encerrar sessão</span><span class="rm-account-setting-state">Sair deste aparelho</span></span><svg class="rm-account-setting-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></button></div></section>
    </div>
    <dialog class="rm-account-dialog" data-account-dialog aria-modal="true" aria-labelledby="rmAccountDialogTitle" aria-describedby="rmAccountDialogDescription">
      <div class="rm-account-dialog-surface"><header><div><h2 id="rmAccountDialogTitle" data-account-dialog-title></h2><p id="rmAccountDialogDescription" data-account-dialog-description></p></div><button type="button" data-account-close aria-label="Fechar">×</button></header>
        <div class="rm-account-dialog-body">
          <section data-account-panel="password" hidden><div data-account-panel-content="password"></div></section>
          <section data-account-panel="mfa" hidden><div data-account-panel-content="mfa"></div></section>
          <section data-account-panel="companies" hidden><div data-account-panel-content="companies"><p class="rm-account-company-status" data-account-companies-state role="status" aria-live="polite"></p><div class="rm-account-company-list" data-account-companies-list></div><button type="button" class="rm-secondary" data-account-companies-retry hidden>Tentar novamente</button></div></section>
          <section data-account-panel="invitation" hidden><div data-account-panel-content="invitation"></div></section>
          <section data-account-panel="logout" hidden><div data-account-panel-content="logout"></div></section>
          <section class="rm-account-discard" data-account-panel="discard" hidden><p data-account-discard-message>Há alterações não salvas.</p><div><button type="button" data-account-discard-stay>Continuar editando</button><button type="button" class="rm-danger" data-account-discard-confirm>Descartar e fechar</button></div></section>
        </div>
        <footer class="rm-account-dialog-footer"><button type="button" data-account-cancel>Cancelar</button></footer>
      </div>
    </dialog>`;
  const accountPanel = name => accountPage.querySelector(`[data-account-panel="${name}"]`);
  const accountPanelContent = name => accountPage.querySelector(`[data-account-panel-content="${name}"]`);
  const accountSummary = $('[data-account-summary]') || $('.rm-account-summary');
  const accountEmail = accountSummary?.querySelector('[data-user-email]');
  const emailVerification = accountSummary?.querySelector('[data-email-verification]');
  const companyName = accountSummary?.querySelector('[data-company-name]');
  const companyCodeRow = accountSummary?.querySelector('[data-company-code-row]');
  if (accountSummary) {
    accountSummary.classList.add('rm-account-summary');
    const slot = accountPage.querySelector('[data-account-summary-slot]');
    if (accountEmail) slot.append(accountEmail);
    if (emailVerification) slot.append(emailVerification);
    companyName?.remove();
    companyCodeRow?.remove();
  }
  const mfaSection = $('[data-mfa]');
  if (mfaSection) {
    mfaSection.querySelector('h3')?.remove();
    const recoveryCodes = mfaSection.querySelector('[data-recovery-codes]');
    const regenerateCodes = mfaSection.querySelector('[data-mfa-regenerate]');
    const setupView = document.createElement('div');
    setupView.className = 'rm-account-mfa-view'; setupView.dataset.accountMfaView = 'setup';
    const recoveryView = document.createElement('div');
    recoveryView.className = 'rm-account-mfa-view'; recoveryView.dataset.accountMfaView = 'codes'; recoveryView.hidden = true;
    const regenerationConfirm = document.createElement('div');
    regenerationConfirm.className = 'rm-account-inline-confirm'; regenerationConfirm.dataset.recoveryRegenerateStep = ''; regenerationConfirm.hidden = true;
    regenerationConfirm.innerHTML = '<p>Gerar novos códigos invalida os códigos anteriores que ainda não foram usados.</p><div><button type="button" data-recovery-regenerate-cancel>Cancelar</button><button type="button" class="rm-danger" data-recovery-regenerate-submit>Gerar novos códigos</button></div><p role="alert" data-recovery-regenerate-error></p>';
    for (const child of [...mfaSection.childNodes]) if (child !== recoveryCodes && child !== regenerateCodes) setupView.append(child);
    if (recoveryCodes) recoveryView.append(recoveryCodes);
    if (regenerateCodes) recoveryView.append(regenerateCodes);
    recoveryView.append(regenerationConfirm);
    mfaSection.replaceChildren(setupView, recoveryView);
    mfaSection.dataset.accountMfaReady = 'true';
    accountPanelContent('mfa')?.append(mfaSection);
  }
  const switchForm = $('[data-switch]'); const invitationForm = $('[data-accept-existing]');
  if (switchForm) accountPanelContent('companies')?.append(switchForm);
  if (companyName) accountPanelContent('companies')?.append(companyName);
  if (companyCodeRow) {
    const details = document.createElement('details'); details.className = 'rm-account-company-details';
    const summary = document.createElement('summary'); summary.textContent = 'Detalhes técnicos';
    details.append(summary, companyCodeRow); accountPanelContent('companies')?.append(details);
  }
  if (invitationForm) accountPanelContent('invitation')?.append(invitationForm);
  const recoveryDetails = $('[data-recovery]');
  const logoutButton = $('[data-logout]'); const accountError = $('[data-account-error]');
  const passwordChangeForm = $('[data-password-change]');
  if (passwordChangeForm) accountPanelContent('password')?.append(passwordChangeForm);
  if (logoutButton) accountPanelContent('logout')?.append(document.createTextNode('Encerrar a sessão neste aparelho. Você poderá entrar novamente quando precisar. '), logoutButton);
  if (accountError) accountPanelContent('logout')?.append(accountError);
  // Keep the authenticated shell; account forms now live on the dedicated settings page.
  host.append(accountPage);
  const accountDialog = accountPage.querySelector('[data-account-dialog]');
  let accountDialogPanelName = '';
  let accountDialogInitialDraft = '';
  let accountDialogReturnFocus = null;
  let accountPageOverlayOpen = false;
  let showRecoveryCodesAfterEnrollment = false;
  let linkedCompanies = [];
  let linkedCompaniesLoad = null;
  let linkedCompaniesRequestId = 0;
  let requestedCompanySwitchId = '';
  const accountPanelCopy = {
    password: ['Alterar senha', 'Confirme sua senha atual para proteger esta alteração.'],
    mfa: ['Verificação em duas etapas', 'Gerencie a proteção da conta sem revelar o autenticador atual.'],
    'recovery-codes': ['Códigos de recuperação', 'Cada código pode ser usado uma única vez.'],
    companies: ['Empresas vinculadas', 'O servidor valida os vínculos antes de trocar a empresa ativa.'],
    invitation: ['Inserir código de convite', 'Aceite um convite enviado para esta conta.'],
    logout: ['Encerrar sessão', 'Confirme para sair desta conta neste aparelho.']
  };
  function setAccountMfaView(view) {
    accountPage.querySelectorAll('[data-account-mfa-view]').forEach(section => { section.hidden = section.dataset.accountMfaView !== view; });
    const isCodes = view === 'codes';
    const title = accountPage.querySelector('[data-account-dialog-title]');
    const description = accountPage.querySelector('[data-account-dialog-description]');
    if (title && isCodes) title.textContent = accountPanelCopy['recovery-codes'][0];
    if (description && isCodes) description.textContent = accountPanelCopy['recovery-codes'][1];
  }
  function openAccountPanel(name, { source = document.activeElement, mfaView = 'setup', force = false } = {}) {
    if (!accountDialog || (!current && !force)) return false;
    const panelName = name === 'recovery-codes' ? 'mfa' : name;
    const copy = accountPanelCopy[name] || accountPanelCopy[panelName];
    if (!copy) return false;
    if (name === 'password') { const status = accountPage.querySelector('[data-password-change-status]'); if (status) status.textContent = ''; }
    accountDialogPanelName = name;
    if (!accountDialog.open) accountDialogReturnFocus = source;
    accountPage.querySelectorAll('[data-account-panel]').forEach(section => { section.hidden = section.dataset.accountPanel !== panelName; });
    accountDialogInitialDraft = accountPanelFormSnapshot(panelName);
    if (panelName === 'mfa') setAccountMfaView(name === 'recovery-codes' ? 'codes' : mfaView);
    const title = accountPage.querySelector('[data-account-dialog-title]');
    const description = accountPage.querySelector('[data-account-dialog-description]');
    if (title) title.textContent = copy[0];
    if (description) description.textContent = copy[1];
    const cancel = accountPage.querySelector('[data-account-cancel]');
    if (cancel) cancel.textContent = name === 'logout' ? 'Voltar' : 'Cancelar';
    if (!accountDialog.open) accountDialog.showModal();
    accountDialog.classList.toggle('rm-account-dialog--long', ['mfa', 'recovery-codes', 'companies', 'invitation'].includes(name));
    syncAccountDialogActions();
    if (name === 'companies') void loadLinkedCompanies(requestedCompanySwitchId);
    requestAnimationFrame(() => {
      const activePanel = accountPanel(panelName);
      const target = [...(activePanel?.querySelectorAll('input:not([disabled]),button:not([disabled]),select:not([disabled]),textarea:not([disabled])') || [])].find(element => !element.closest('[hidden]') && element.getClientRects().length > 0);
      (target || accountPage.querySelector('[data-account-close]') || accountPage.querySelector('[data-account-dialog-title]'))?.focus();
    });
    return true;
  }
  function syncAccountDialogActions() {
    const isMfaPanel = accountDialogPanelName === 'mfa' || accountDialogPanelName === 'recovery-codes';
    const pendingEnrollment = accountPage.querySelector('[data-mfa-confirm]')?.hidden === false;
    const identityStep = accountPage.querySelector('[data-mfa-replace-verify]')?.hidden === false;
    const recoveryCodesVisible = Boolean(accountPage.querySelector('[data-recovery-code-list]')?.textContent?.trim());
    const regenerateConfirmation = accountPage.querySelector('[data-recovery-regenerate-step]')?.hidden === false;
    const handledInside = isMfaPanel && (pendingEnrollment || identityStep || recoveryCodesVisible || regenerateConfirmation);
    const headerClose = accountPage.querySelector('[data-account-close]');
    const footer = accountPage.querySelector('.rm-account-dialog-footer');
    if (headerClose) headerClose.hidden = handledInside;
    if (footer) footer.hidden = handledInside;
  }
  function companyNameForDisplay(company) {
    const name = typeof company?.name === 'string' ? company.name.trim() : '';
    if (!name || /^(?:synthetic\b|__campaign_|[0-9a-f]{8}-[0-9a-f-]{27,})/iu.test(name)) return 'Registro empresarial';
    return name;
  }
  function companyStateForDisplay(company) {
    if (company?.isActive) return 'Selecionada';
    const membership = { active: 'Vínculo ativo', invited: 'Convite pendente', suspended: 'Vínculo suspenso', revoked: 'Vínculo encerrado' }[company?.membershipStatus] || 'Vínculo não disponível';
    const status = { active: 'Empresa ativa', suspended: 'Empresa suspensa', inactive: 'Empresa indisponível' }[company?.companyStatus] || '';
    return status ? `${membership} · ${status}` : membership;
  }
  function renderLinkedCompanies(companies, requestedId = '') {
    const state = accountPage.querySelector('[data-account-companies-state]');
    const list = accountPage.querySelector('[data-account-companies-list]');
    const retry = accountPage.querySelector('[data-account-companies-retry]');
    const form = accountPage.querySelector('[data-switch]');
    const select = form?.elements.companyId;
    const submit = form?.querySelector('[type="submit"]');
    if (!state || !list || !select || !form) return;
    list.replaceChildren();
    select.replaceChildren(new Option('Escolha uma empresa', ''));
    const visibleCompanies = companies.filter(company => company && typeof company.companyId === 'string' && typeof company.name === 'string');
    for (const company of visibleCompanies) {
      const row = document.createElement('article'); row.className = 'rm-account-company-row';
      const heading = document.createElement('h3'); heading.textContent = companyNameForDisplay(company);
      const badge = document.createElement('span'); badge.className = 'rm-account-company-state'; badge.dataset.state = company.isActive ? 'current' : 'linked'; badge.textContent = companyStateForDisplay(company);
      const note = document.createElement('p'); note.textContent = company.isActive ? 'Empresa ativa nesta sessão.' : company.canSwitch ? 'Disponível para seleção por esta conta.' : 'Este vínculo não pode ser ativado nesta sessão.';
      row.append(heading, badge, note);
      if (companyNameForDisplay(company) === 'Registro empresarial') {
        const details = document.createElement('details'); details.className = 'rm-account-company-details';
        const summary = document.createElement('summary'); summary.textContent = 'Detalhes técnicos';
        const technical = document.createElement('p'); technical.textContent = `Nome cadastrado: ${company.name} · Identificador: ${company.companyId}`;
        details.append(summary, technical); row.append(details);
      }
      list.append(row);
      if (company.canSwitch && !company.isActive) select.add(new Option(companyNameForDisplay(company), company.companyId));
    }
    if (!visibleCompanies.length) {
      state.textContent = 'Nenhuma empresa vinculada foi disponibilizada para esta sessão.';
      form.hidden = true; retry.hidden = true; return;
    }
    const active = visibleCompanies.find(company => company.isActive);
    const alternatives = visibleCompanies.filter(company => company.canSwitch && !company.isActive);
    if (active && visibleCompanies.length === 1) state.textContent = `${companyNameForDisplay(active)} está selecionada. Esta conta tem somente uma empresa vinculada; não há outra para trocar.`;
    else if (active) state.textContent = `Empresa selecionada: ${companyNameForDisplay(active)}.`;
    else state.textContent = 'Empresas vinculadas a esta conta.';
    if (alternatives.length) {
      form.hidden = false;
      if (requestedId && alternatives.some(company => company.companyId === requestedId)) select.value = requestedId;
      if (submit) submit.disabled = !select.value;
    } else { form.hidden = true; if (submit) submit.disabled = true; }
    retry.hidden = true;
    accountDialogInitialDraft = accountPanelFormSnapshot('companies');
  }
  async function loadLinkedCompanies(requestedId = '') {
    if (linkedCompaniesLoad) return linkedCompaniesLoad.then(() => { if (requestedId && linkedCompanies.length) renderLinkedCompanies(linkedCompanies, requestedId); });
    const state = accountPage.querySelector('[data-account-companies-state]');
    const retry = accountPage.querySelector('[data-account-companies-retry]');
    const list = accountPage.querySelector('[data-account-companies-list]');
    const form = accountPage.querySelector('[data-switch]');
    const requestId = ++linkedCompaniesRequestId;
    const userId = current?.userId;
    if (state) state.textContent = 'Carregando empresas vinculadas…';
    if (list) list.replaceChildren();
    if (form) form.hidden = true;
    if (retry) retry.hidden = true;
    linkedCompaniesLoad = (async () => {
      try {
        const result = await request('/identity/companies');
        if (!Array.isArray(result?.companies) || result.companies.some(company => !company || typeof company.companyId !== 'string' || typeof company.name !== 'string' || typeof company.isActive !== 'boolean' || typeof company.canSwitch !== 'boolean')) throw Object.assign(new Error(), { code: 'INVALID_RESPONSE' });
        if (requestId !== linkedCompaniesRequestId || current?.userId !== userId) return;
        linkedCompanies = result.companies;
        renderLinkedCompanies(linkedCompanies, requestedId);
      } catch (error) {
        if (requestId !== linkedCompaniesRequestId || current?.userId !== userId) return;
        if (state) state.textContent = message(error);
        if (retry) retry.hidden = false;
      } finally {
        if (requestId === linkedCompaniesRequestId) linkedCompaniesLoad = null;
      }
    })();
    return linkedCompaniesLoad;
  }
  function accountPanelFormSnapshot(name) {
    const form = accountPanelContent(name)?.querySelector('form');
    if (!form) return '';
    return JSON.stringify([...form.elements].filter(field => field.name && !['currentPassword','currentMfaCode','mfaCode'].includes(field.name) && field.type !== 'submit').map(field => ({ name: field.name, type: field.type || '',
      value: ['checkbox','radio'].includes(field.type) ? String(field.checked) : field.value })));
  }
  function accountPanelHasDraft(name = accountDialogPanelName) {
    const panelName = name === 'recovery-codes' ? 'mfa' : name;
    const form = accountPanelContent(panelName)?.querySelector('form');
    if (!form || form.dataset.saving === 'true') return false;
    return accountPanelFormSnapshot(panelName) !== accountDialogInitialDraft;
  }
  function showAccountDiscardPrompt(messageText, confirmText = 'Descartar e fechar') {
    accountPanel('discard').hidden = false;
    accountPage.querySelectorAll('[data-account-panel]').forEach(section => { if (section.dataset.accountPanel !== 'discard') section.hidden = true; });
    accountPage.querySelector('[data-account-discard-message]').textContent = messageText;
    accountPage.querySelector('[data-account-discard-confirm]').textContent = confirmText;
    accountPage.querySelector('[data-account-discard-stay]').focus();
  }
  function closeAccountDialog(force = false) {
    if (!accountDialog?.open) return true;
    const activeForm = accountPanelContent(accountDialogPanelName === 'recovery-codes' ? 'mfa' : accountDialogPanelName)?.querySelector('form');
    const pendingAction = mfaStarting || activeForm?.dataset.saving === 'true' || activeForm?.dataset.submitting === 'true' || activeForm?.dataset.accepting === 'true' || accountPage.querySelector('[data-recovery-regenerate-submit]')?.dataset.saving === 'true' || (accountDialogPanelName === 'logout' && logoutButton?.dataset.saving === 'true');
    if (!force && pendingAction) { accountPage.querySelector('[data-account-dialog-description]').textContent = 'Aguarde a confirmação da operação antes de fechar esta tela.'; return false; }
    const pendingEnrollment = accountPage.querySelector('[data-mfa-confirm]')?.hidden === false;
    if (!force && pendingEnrollment) {
      const feedback = accountPage.querySelector('[data-mfa-error]');
      if (feedback) feedback.textContent = 'Para sair, cancele primeiro a configuração pendente. O autenticador atual não será alterado.';
      accountPage.querySelector('[data-mfa-cancel]')?.focus();
      return false;
    }
    if (!force && mfaLocked) { accountPage.querySelector('[data-account-dialog-description]').textContent = 'Conclua a verificação em duas etapas para acessar o aplicativo.'; accountPage.querySelector('[data-mfa-start]:not([hidden]),[data-mfa-replace]:not([hidden])')?.focus(); return false; }
    const shownRecoveryCodes = accountPage.querySelector('[data-recovery-code-list]')?.textContent?.trim();
    if (!force && shownRecoveryCodes) {
      showAccountDiscardPrompt('Os códigos são exibidos uma única vez. Se você ainda não os guardou, continue nesta tela.', 'Ocultar códigos e fechar');
      return false;
    }
    if (!force && accountPanelHasDraft()) {
      showAccountDiscardPrompt('Há informações digitadas que ainda não foram enviadas. Deseja descartá-las?');
      return false;
    }
    accountDialog.close();
    return true;
  }
  function openAccountPageOverlay(source = trigger) {
    if (!current || appKind !== 'motoboy' || mfaLocked) return;
    accountDialogReturnFocus = source;
    accountPageOverlayOpen = true;
    accountPage.hidden = false;
    accountPage.classList.add('rm-account-settings-page--overlay');
    accountPage.setAttribute('role', 'dialog');
    accountPage.setAttribute('aria-modal', 'true');
    accountPage.setAttribute('aria-labelledby', 'rmAccountPageHeading');
    const app = applicationRoot();
    if (app) { app.inert = true; app.setAttribute('aria-hidden', 'true'); }
    document.body.dataset.accountSettingsOpen = 'true';
    trigger.setAttribute('aria-expanded', 'true');
    requestAnimationFrame(() => accountPage.querySelector('.rm-account-settings-heading h2')?.focus());
  }
  function closeAccountPageOverlay(force = false) {
    if (!accountPageOverlayOpen) return true;
    if (accountDialog.open && !closeAccountDialog(force)) return false;
    accountPageOverlayOpen = false;
    accountPage.hidden = true;
    accountPage.classList.remove('rm-account-settings-page--overlay');
    accountPage.removeAttribute('role'); accountPage.removeAttribute('aria-modal'); accountPage.removeAttribute('aria-labelledby');
    delete document.body.dataset.accountSettingsOpen;
    const app = applicationRoot();
    const gated = host.dataset.gated === 'true';
    if (app) { app.inert = gated; app.setAttribute('aria-hidden', String(gated)); }
    trigger.hidden = !current || mfaLocked || driverLinkRequired;
    trigger.setAttribute('aria-expanded', 'false');
    if (accountDialogReturnFocus?.isConnected && !accountDialogReturnFocus.closest('[hidden]')) accountDialogReturnFocus.focus();
    else if (!gated) trigger.focus();
    return true;
  }
  accountPage.addEventListener('keydown', event => {
    if (!accountPageOverlayOpen || accountDialog.open) return;
    if (event.key === 'Escape') { event.preventDefault(); closeAccountPageOverlay(); return; }
    if (event.key !== 'Tab') return;
    const controls = [...accountPage.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[href],[tabindex]:not([tabindex="-1"])')]
      .filter(element => !element.closest('[hidden]') && element.getClientRects().length > 0);
    if (!controls.length) { event.preventDefault(); accountPage.querySelector('h2')?.focus(); return; }
    if (event.shiftKey && document.activeElement === controls[0]) { event.preventDefault(); controls.at(-1).focus(); }
    else if (!event.shiftKey && document.activeElement === controls.at(-1)) { event.preventDefault(); controls[0].focus(); }
  });
  accountDialog?.addEventListener('cancel', event => { event.preventDefault(); closeAccountDialog(); });
  accountDialog?.addEventListener('click', event => { if (event.target === accountDialog) closeAccountDialog(); });
  accountDialog?.addEventListener('close', () => {
    if (accountDialog.open) return;
    accountPanelContent(accountDialogPanelName === 'recovery-codes' ? 'mfa' : accountDialogPanelName)?.querySelectorAll('form').forEach(form => form.reset());
    accountPage.classList.remove('rm-account-dialog-open');
    const recoveryList = accountPage.querySelector('[data-recovery-code-list]');
    if (recoveryList?.textContent) recoveryList.textContent = '';
    const recoveryCodes = accountPage.querySelector('[data-recovery-codes]');
    if (recoveryCodes) recoveryCodes.hidden = true;
    accountDialogPanelName = '';
    accountDialogInitialDraft = '';
    syncAccountDialogActions();
    if (accountDialogReturnFocus?.isConnected && !accountDialogReturnFocus.closest('[hidden]')) accountDialogReturnFocus.focus();
  });
  accountPage.querySelector('[data-account-close]')?.addEventListener('click', () => closeAccountDialog());
  accountPage.querySelector('[data-account-cancel]')?.addEventListener('click', () => closeAccountDialog());
  accountPage.querySelector('[data-account-discard-stay]')?.addEventListener('click', () => {
    const name = accountDialogPanelName === 'recovery-codes' ? 'mfa' : accountDialogPanelName;
    accountPage.querySelectorAll('[data-account-panel]').forEach(section => { section.hidden = section.dataset.accountPanel !== name; });
    if (name === 'mfa') setAccountMfaView(accountDialogPanelName === 'recovery-codes' ? 'codes' : 'setup');
    accountPage.querySelector('[data-account-close]')?.focus();
  });
  accountPage.querySelector('[data-account-discard-confirm]')?.addEventListener('click', () => {
    const activeName = accountDialogPanelName === 'recovery-codes' ? 'mfa' : accountDialogPanelName;
    accountPanelContent(activeName)?.querySelector('form')?.reset();
    const recoveryList = accountPage.querySelector('[data-recovery-code-list]'); if (recoveryList) recoveryList.textContent = '';
    const recoveryCodes = accountPage.querySelector('[data-recovery-codes]'); if (recoveryCodes) recoveryCodes.hidden = true;
    accountPanel('discard').hidden = true;
    closeAccountDialog(true);
  });
  accountPage.querySelectorAll('[data-account-open]').forEach(button => button.addEventListener('click', () => {
    const name = button.dataset.accountOpen;
    openAccountPanel(name, { source: button, mfaView: name === 'recovery-codes' ? 'codes' : 'setup' });
  }));
  accountPage.querySelector('[data-account-companies-retry]')?.addEventListener('click', () => { if (!linkedCompaniesLoad) void loadLinkedCompanies(requestedCompanySwitchId); });
  accountPage.querySelector('[data-switch]')?.elements.companyId?.addEventListener('change', event => {
    const submit = event.currentTarget.form?.querySelector('[type="submit"]');
    if (submit) submit.disabled = !linkedCompanies.some(company => company.companyId === event.currentTarget.value && company.canSwitch && !company.isActive);
  });
  accountPage.querySelector('[data-recovery-regenerate-cancel]')?.addEventListener('click', () => { accountPage.querySelector('[data-recovery-regenerate-step]').hidden = true; syncAccountDialogActions(); accountPage.querySelector('[data-mfa-regenerate]')?.focus(); });
  accountPage.querySelector('[data-mfa-regenerate]')?.addEventListener('click', event => { event.preventDefault(); const confirmBox = accountPage.querySelector('[data-recovery-regenerate-step]'); if (confirmBox) confirmBox.hidden = false; syncAccountDialogActions(); accountPage.querySelector('[data-recovery-regenerate-submit]')?.focus(); });
  accountPage.querySelector('[data-recovery-regenerate-submit]')?.addEventListener('click', async event => {
    const button = event.currentTarget; if (button.disabled || button.dataset.saving === 'true') return; button.dataset.saving = 'true'; button.disabled = true;
    const confirmBox = accountPage.querySelector('[data-recovery-regenerate-step]'); const cancel = accountPage.querySelector('[data-recovery-regenerate-cancel]'); if (cancel) cancel.disabled = true; confirmBox?.setAttribute('aria-busy','true');
    const error = accountPage.querySelector('[data-recovery-regenerate-error]'); if (error) error.textContent = '';
    try {
      const result = await request('/identity/mfa/recovery-codes', { method: 'POST', body: '{}' });
      if (!Array.isArray(result?.recoveryCodes) || result.recoveryCodes.some(code => typeof code !== 'string' || !code)) throw Object.assign(new Error(), { code: 'INVALID_RESPONSE' });
      accountPage.querySelector('[data-recovery-code-list]').textContent = result.recoveryCodes.join('\n');
      accountPage.querySelector('[data-recovery-codes]').hidden = false;
      accountPage.querySelector('[data-recovery-regenerate-step]').hidden = true;
      accountPage.querySelector('[data-mfa-start-status]').textContent = 'Novos códigos gerados. Guarde-os agora; eles não poderão ser consultados novamente.';
      syncAccountDialogActions(); accountPage.querySelector('[data-recovery-codes-dismiss]')?.focus();
    } catch (errorValue) { if (error) error.textContent = message(errorValue); }
    finally { delete button.dataset.saving; button.disabled = false; if (cancel) cancel.disabled = false; confirmBox?.removeAttribute('aria-busy'); }
  });
  accountPage.querySelector('[data-account-page-close]')?.addEventListener('click', () => closeAccountPageOverlay());
  const applicationRoot = () => document.querySelector('#app') || document.querySelector('.app');
  let mfaLocked = false;
  let platformAdminContext = null;
  let pendingLoginCompanyId = '';
  let pendingLoginPlatformAdmin = false;
  let loginContextCompanies = [];
  let contextFromAdmin = false;
  let driverLinkRequired = false;
  const appKind = document.currentScript?.dataset.app || 'restaurante';
  function updateTriggerLabel() {
    trigger.textContent = offlineMode ? 'Dados locais' : 'Conta';
    const opensAccountPage = Boolean(current && !mfaLocked && !driverLinkRequired);
    trigger.setAttribute('aria-label', opensAccountPage ? 'Abrir Conta e segurança' : offlineMode ? 'Abrir conta; modo local, sem sessão autenticada' : 'Abrir conta e acesso');
    trigger.setAttribute('aria-controls', opensAccountPage ? 'rmAccountSettingsPage' : 'rmIdentityPanel');
    trigger.title = offlineMode ? 'Modo local: sem sessão autenticada' : 'Abrir conta e acesso';
    const close = accountPage.querySelector('[data-account-page-close]');
    if (close) close.hidden = false;
  }
  if (appKind !== 'restaurante') $('[data-admin]').remove();
  function message(error) { return codeMessages[error?.code] || (error?.network ? codeMessages.NETWORK : 'Não foi possível concluir. Revise os dados e tente novamente.'); }
  function presentLoginContext(companies, isPlatformAdmin, { defaultAdmin = true, fromAdmin = false } = {}) {
    const section = $('[data-login-context]'), form = $('[data-login-context-form]'), select = form?.elements.context;
    if (!section || !form || !select) throw Object.assign(new Error(), { code: 'INVALID_RESPONSE' });
    loginContextCompanies = companies.filter(company => company && typeof company.companyId === 'string' && typeof company.name === 'string');
    if (!loginContextCompanies.length) throw Object.assign(new Error(), { code: 'INVALID_RESPONSE' });
    const duplicates = new Map();
    for (const company of loginContextCompanies) { const key=company.name.trim().toLocaleLowerCase(); duplicates.set(key,(duplicates.get(key)||0)+1); }
    select.replaceChildren();
    if (isPlatformAdmin) select.add(new Option('Administração RotaMoto','__platform_admin_context__'));
    const shortCodes=loginContextCompanies.map(company=>company.companyId.replace(/[^a-z0-9]/giu,'').toLocaleUpperCase());
    loginContextCompanies.forEach((company,index)=>{const key=company.name.trim().toLocaleLowerCase();let codeLength=6;while(shortCodes.some((code,codeIndex)=>codeIndex!==index&&code.slice(-codeLength)===shortCodes[index].slice(-codeLength))&&codeLength<shortCodes[index].length)codeLength+=1;const label=duplicates.get(key)>1?`${companyNameForDisplay(company)} · código ${shortCodes[index].slice(-codeLength)}`:companyNameForDisplay(company);select.add(new Option(label,company.companyId))});
    select.value=isPlatformAdmin&&defaultAdmin?'__platform_admin_context__':(fromAdmin?'':pendingLoginCompanyId)||loginContextCompanies[0].companyId;
    section.hidden=false;$('[data-login]').hidden=true;$('[data-platform-admin-context]').hidden=true;$('[data-login-context-error]').textContent='';contextFromAdmin=fromAdmin;setOpen(true);select.focus();
  }
  async function finishLoginContext(choice) {
    const adminChoice=choice==='__platform_admin_context__';
    if(adminChoice&&!current?.platformAdmin&&!pendingLoginPlatformAdmin)throw Object.assign(new Error(),{code:'FORBIDDEN'});
    if(!adminChoice){const company=loginContextCompanies.find(item=>item.companyId===choice&&item.canSwitch!==false);if(!company)throw Object.assign(new Error(),{code:'FORBIDDEN'});const activeId=current?.activeCompanyId||pendingLoginCompanyId;if(activeId!==choice)await request('/identity/tenant',{method:'POST',body:JSON.stringify({companyId:choice})})}
    platformAdminContext=adminChoice;$('[data-login-context]').hidden=true;pendingLoginCompanyId='';pendingLoginPlatformAdmin=false;contextFromAdmin=false;
    const session=await restore();if(!session)throw Object.assign(new Error(),{code:'UNAUTHENTICATED'});
    if(adminChoice){$('[data-platform-admin-context]').hidden=false;setStatus('Contexto administrativo global · operação empresarial não selecionada');setOpen(true);return}
    if(session.mfaEnrollmentRequired){setOpen(true);$('[data-mfa-start]')?.focus();return}
    await syncAfterAuthentication();setOpen(false);
  }
  $('[data-login-context-form]')?.addEventListener('submit',async event=>{event.preventDefault();const form=event.currentTarget;if(form.dataset.saving==='true'||!form.reportValidity())return;form.dataset.saving='true';setBusy(form,true);$('[data-login-context-error]').textContent='';try{await finishLoginContext(form.elements.context.value)}catch(error){$('[data-login-context-error]').textContent=message(error)}finally{delete form.dataset.saving;setBusy(form,false)}});
  $('[data-login-context-cancel]')?.addEventListener('click',async()=>{if(contextFromAdmin&&current?.platformAdmin){$('[data-login-context]').hidden=true;contextFromAdmin=false;platformAdminContext=true;showSession(current);setOpen(true);return}try{await request('/identity/logout',{method:'POST',body:'{}'})}catch(_){}invalidateSessionReads();csrf=null;current=null;window.RotaMotoSessionGuard?.clearCsrfToken();pendingLoginCompanyId='';pendingLoginPlatformAdmin=false;loginContextCompanies=[];$('[data-login-context]').hidden=true;showSession(null);setOpen(true)});
  $('[data-admin-business-context]')?.addEventListener('click',async()=>{try{await loadLinkedCompanies();if(!linkedCompanies.length)throw Object.assign(new Error(),{code:'INVALID_RESPONSE'});presentLoginContext(linkedCompanies.filter(company=>company.canSwitch),true,{defaultAdmin:false,fromAdmin:true})}catch(error){$('[data-login-context-error]').textContent=message(error)}});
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
    const anchor = current && !platformAdminContext || offlineMode ? app?.querySelector('.top') : null;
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
    if (open) {
      if (mfaLocked) openAccountPanel('mfa', { source: trigger, force: true });
      else (visibleControls()[0] || panel).focus();
    }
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
    closeAccountDialog(true);
    showRecoveryCodesAfterEnrollment = false;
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
    if (session && platformAdminContext === null) platformAdminContext = Boolean(session.platformAdmin);
    if (!session) { platformAdminContext = null; try { localStorage.removeItem('rotaMoto.activeCompanyHint'); } catch (_) {} }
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
    const platformContext = Boolean(session?.platformAdmin && platformAdminContext === true);
    window.RotaMotoPlatformAdminContext = platformContext;
    $('[data-platform-admin-context]').hidden = !platformContext;
    if (!session || driverLinkRequired) {
      if (!session) { linkedCompaniesRequestId += 1; linkedCompaniesLoad = null; linkedCompanies = []; requestedCompanySwitchId = ''; loginContextCompanies = []; $('[data-login-context]').hidden = true; }
      closeAccountDialog(true);
      if (accountPageOverlayOpen) { accountPageOverlayOpen = false; accountPage.hidden = true; accountPage.classList.remove('rm-account-settings-page--overlay'); accountPage.removeAttribute('role'); accountPage.removeAttribute('aria-modal'); accountPage.removeAttribute('aria-labelledby'); delete document.body.dataset.accountSettingsOpen; }
    }
    $('[data-driver-link-required]').hidden = !driverLinkRequired;
    const appRoot = applicationRoot();
    const accountPageModal = Boolean(accountPageOverlayOpen && session && !mfaLocked && !driverLinkRequired);
    const appReady = appKind !== 'motoboy' || window.RotaMotoAppReady === true;
    const appAuthorized = Boolean(session && !mfaLocked && !driverLinkRequired && !platformContext && appReady);
    if (appRoot) { appRoot.hidden = !appAuthorized; appRoot.inert = !appAuthorized || accountPageModal; appRoot.setAttribute('aria-hidden', String(!appAuthorized || accountPageModal)); }
    document.body.dataset.mfaLocked = String(mfaLocked);
    document.body.dataset.driverLinkRequired = String(driverLinkRequired);
    host.dataset.mfaLocked = String(mfaLocked);
    host.dataset.driverLinkRequired = String(driverLinkRequired);
    host.dataset.gated = String(!session && !offlineMode);
    if (adminPanel) adminPanel.hidden = mfaLocked || !(session && appKind === 'restaurante' && session.permissions?.includes('company.manage'));
    $('[data-close]').hidden = mfaLocked || driverLinkRequired;
    $('[data-accept-existing]').hidden = mfaLocked || driverLinkRequired;
    $('[data-switch]').hidden = true;
    $('[data-offline]').hidden = mfaLocked || Boolean(session);
    $('[data-recovery]').hidden = mfaLocked || Boolean(session);
    $('[data-invitation]').hidden = mfaLocked || Boolean(session);
    const mfaGatePage = Boolean(mfaLocked || (showRecoveryCodesAfterEnrollment && accountPage.parentElement === panel));
    accountPage.classList.toggle('rm-mfa-only', mfaGatePage);
    if (mfaGatePage) { if (accountPage.parentElement !== panel) panel.append(accountPage); accountPage.hidden = false; }
    else { if (accountPage.parentElement === panel) host.append(accountPage); accountPage.hidden = !accountPageOverlayOpen; }
    trigger.hidden = mfaLocked || driverLinkRequired || accountPageOverlayOpen; placeTrigger(); updateTriggerLabel();
    if (session) {
      $('[data-user-email]').textContent = session.email;
      $('[data-company-id]').textContent = session.activeCompanyId;
      $('[data-email-verification]').textContent=session.emailVerified?'Email confirmado':'Email ainda não confirmado';
      const companyLabel = typeof session.activeCompanyName === 'string' && session.activeCompanyName.trim() ? session.activeCompanyName.trim() : 'Empresa ativa';
      $('[data-company-name]').textContent = companyLabel;
      $('[data-account-summary-company]').textContent = `Empresa ativa · ${companyLabel}`;
      $('[data-account-mfa-summary]').textContent = session.mfaEnrollmentRequired ? 'Configuração pendente' : session.mfaConfigured ? 'Ativa' : 'Inativa';
      const mfaBox=$('[data-mfa]');mfaBox.hidden=false;
      $('[data-mfa-status]').textContent=session.mfaEnrollmentRequired?'Acesso limitado até confirmar o autenticador.':session.mfaConfigured?'Verificação em duas etapas configurada. A chave não pode ser consultada novamente.':'Ative a verificação em duas etapas para adicionar uma proteção à sua conta.';
      $('[data-mfa-start]').hidden=Boolean(session.mfaConfigured&&!session.mfaEnrollmentRequired);
      $('[data-mfa-replace]').hidden=!(session.mfaConfigured&&session.mfaVerified&&!session.mfaEnrollmentRequired);
      $('[data-mfa-regenerate]').hidden=!(session.mfaConfigured&&session.mfaVerified&&session.permissions?.includes('company.manage'));
      const recoveryButton=accountPage.querySelector('[data-account-open="recovery-codes"]');
      if (recoveryButton) { recoveryButton.disabled = $('[data-mfa-regenerate]').hidden; recoveryButton.title = recoveryButton.disabled ? 'Disponível após configurar a verificação em duas etapas e ter autorização para gerenciar os códigos.' : ''; }
      setStatus(mfaLocked?'Acesso bloqueado · configure e confirme a verificação em duas etapas':driverLinkRequired?'Conta autenticada · vínculo de motoboy necessário':'Sessão ativa');
      $('[data-login-error]').textContent = '';
      if (!mfaLocked && adminPanel && !adminPanel.hidden) loadAdmin().catch(error => { $('[data-admin-error]').textContent = message(error); });
      if (platformContext && appKind === 'motoboy') { setStatus('Contexto administrativo global · selecione um vínculo para operar como motoboy'); setOpen(true); }
    } else {
      setStatus(offlineMode ? 'Sem conta do servidor · dados deste aparelho' : navigator.onLine === false ? 'Sem conexão · usando dados deste aparelho' : 'Entre para acessar sua conta.');
    }
  }
  window.addEventListener('rotamoto:app-ready', event => {
    if (event.detail?.ok === false) { setStatus('Sessão ativa · não foi possível isolar os dados locais'); return; }
    if (current && !mfaLocked && !driverLinkRequired) showSession(current);
  });
  window.addEventListener('rotamoto:auth-revoked', () => { if (appKind === 'motoboy') window.RotaMotoAppReady = false; });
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
  function applyMailAction(){let params;try{params=new URLSearchParams(location.hash.slice(1))}catch(_){return}const action=params.get('action'),token=params.get('token');if(!token||token.length>43)return;if(action==='password_recovery'){$('[data-recovery-consume] [name=token]').value=token;$('[data-recovery]').open=true;setOpen(true)}else if(['owner_invitation','membership_invitation'].includes(action)){invitationKind=action;$('[data-accept-invitation] [name=token]').value=token;$('[data-invitation]').open=true;setOpen(true)}if(action==='password_recovery'||['owner_invitation','membership_invitation'].includes(action))history.replaceState(null,'',location.pathname+location.search)}
  applyMailAction();
  function renderMfaQr(uri){const canvas=$('[data-mfa-qr]'),context=canvas?.getContext('2d'),encoder=window.RotaMotoQRCode;if(!canvas||!context||typeof encoder!=='function')throw new Error('QR local indisponível. Use a chave manual.');const code=new encoder(0,window.RotaMotoQRErrorCorrectLevel?.M??0);code.addData(uri);code.make();const modules=code.getModuleCount(),scale=Math.floor(canvas.width/(modules+8)),offset=Math.floor((canvas.width-modules*scale)/2);context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);context.fillStyle='#111';for(let row=0;row<modules;row++)for(let column=0;column<modules;column++)if(code.isDark(row,column))context.fillRect(offset+column*scale,offset+row*scale,scale,scale)}
  function clearMfaEnrollment(){const canvas=$('[data-mfa-qr]');canvas?.getContext('2d')?.clearRect(0,0,canvas.width,canvas.height);if(canvas)canvas.hidden=true;$('[data-mfa-secret]').value=''}
  async function startMfaEnrollment(button,credentials={}){const feedback=$('[data-mfa-start-status]');if(mfaStarting)return false;mfaStarting=true;host.querySelectorAll('[data-mfa-start],[data-mfa-replace]').forEach(control=>{control.disabled=true;control.setAttribute('aria-busy','true')});feedback.textContent='';$('[data-mfa-error]').textContent='';$('[data-mfa-status]').textContent='Preparando a configuração…';try{const result=await request('/identity/mfa/enrollment',{method:'POST',body:JSON.stringify(credentials)});let uri;try{uri=new URL(result?.otpauthUri)}catch(_){throw Object.assign(new Error(),{code:'MFA_ENROLLMENT_INVALID_RESPONSE'})}if(typeof result?.secret!=='string'||! /^[A-Z2-7]{16,128}$/u.test(result.secret)||uri.protocol!=='otpauth:'||uri.hostname!=='totp'||!uri.pathname.slice(1)||uri.searchParams.get('secret')!==result.secret)throw Object.assign(new Error(),{code:'MFA_ENROLLMENT_INVALID_RESPONSE'});$('[data-mfa-secret]').value=result.secret;$('[data-mfa-start]').hidden=true;$('[data-mfa-replace]').hidden=true;$('[data-mfa-replace-verify]').hidden=true;const form=$('[data-mfa-confirm]');form.hidden=false;syncAccountDialogActions();try{const canvas=$('[data-mfa-qr]');canvas.hidden=false;renderMfaQr(result.otpauthUri);$('[data-mfa-status]').textContent='Escaneie o QR Code ou use a nova chave manual. Confirme com um código do autenticador novo.'}catch(_){$('[data-mfa-qr]').hidden=true;$('[data-mfa-status]').textContent='O QR Code não pôde ser exibido neste aparelho. Use a nova chave manual abaixo.';feedback.textContent='QR Code indisponível; a chave manual continua disponível.'}form.querySelector('[name=code]').focus();return true}catch(error){feedback.textContent=error?.code==='MFA_ENROLLMENT_INVALID_RESPONSE'?'O servidor respondeu de forma inesperada. Atualize a página e tente novamente.':message(error);$('[data-mfa-status]').textContent='Não foi possível iniciar a verificação em duas etapas.';return false}finally{mfaStarting=false;host.querySelectorAll('[data-mfa-start],[data-mfa-replace]').forEach(control=>{control.disabled=false;control.removeAttribute('aria-busy')})}}
  $('[data-mfa-start]').addEventListener('click',event=>startMfaEnrollment(event.currentTarget));
  $('[data-mfa-replace]').addEventListener('click',()=>{const form=$('[data-mfa-replace-verify]');form.hidden=false;$('[data-mfa-start]').hidden=true;$('[data-mfa-replace]').hidden=true;$('[data-mfa-replace-status]').textContent='';syncAccountDialogActions();form.elements.currentPassword.focus()});
  $('[data-mfa-replace-cancel]').addEventListener('click',()=>{const form=$('[data-mfa-replace-verify]');form.reset();form.hidden=true;$('[data-mfa-start]').hidden=Boolean(current?.mfaConfigured&&!current?.mfaEnrollmentRequired);$('[data-mfa-replace]').hidden=!(current?.mfaConfigured&&current?.mfaVerified&&!current?.mfaEnrollmentRequired);$('[data-mfa-replace-status]').textContent='';syncAccountDialogActions()});
  $('[data-mfa-replace-verify]').addEventListener('submit',async event=>{event.preventDefault();const form=event.currentTarget;if(mfaStarting||form.dataset.saving==='true'||!form.reportValidity())return;form.dataset.saving='true';setBusy(form,true);$('[data-mfa-replace-status]').textContent='';try{const started=await startMfaEnrollment(form.querySelector('[type=submit]'),{currentPassword:form.elements.currentPassword.value,currentMfaCode:form.elements.currentMfaCode.value});if(started){form.reset();form.hidden=true}else $('[data-mfa-replace-status]').textContent=$('[data-mfa-start-status]').textContent}finally{delete form.dataset.saving;setBusy(form,false)}});
  $('[data-mfa-cancel]').addEventListener('click',async event=>{const button=event.currentTarget;if(mfaStarting||button.disabled)return;mfaStarting=true;button.disabled=true;try{const result=await request('/identity/mfa/enrollment/cancel',{method:'POST',body:'{}'});if(result.cancelled!==true&&result.cancelled!==false)throw Object.assign(new Error(),{code:'MFA_ENROLLMENT_INVALID_RESPONSE'});invalidateSessionReads();clearMfaEnrollment();$('[data-mfa-confirm]').reset();$('[data-mfa-confirm]').hidden=true;$('[data-mfa-start-status]').textContent='';await restore();$('[data-mfa-status]').textContent=result.cancelled?(current?.mfaConfigured?'Configuração cancelada. O autenticador atual continua ativo.':'Configuração cancelada.'):'Não havia uma configuração pendente para cancelar.';syncAccountDialogActions()}catch(error){$('[data-mfa-start-status]').textContent=message(error)}finally{mfaStarting=false;button.disabled=false}});
  $('[data-mfa-confirm]').addEventListener('submit',async event=>{event.preventDefault();const form=event.currentTarget;if(!form.reportValidity()||form.dataset.saving==='true')return;form.dataset.saving='true';setBusy(form,true);try{const result=await request('/identity/mfa/enrollment/confirm',{method:'POST',body:JSON.stringify({code:form.elements.code.value})});if(!Array.isArray(result?.recoveryCodes)||result.recoveryCodes.some(code=>typeof code!=='string'||!code))throw Object.assign(new Error(),{code:'INVALID_RESPONSE'});invalidateSessionReads();clearMfaEnrollment();form.hidden=true;$('[data-recovery-code-list]').textContent=result.recoveryCodes.join('\n');$('[data-recovery-codes]').hidden=false;showRecoveryCodesAfterEnrollment=true;await restore();setAccountMfaView('codes');openAccountPanel('recovery-codes',{force:true,source:accountDialogReturnFocus});$('[data-mfa-status]').textContent='Verificação em duas etapas confirmada. Guarde os novos códigos; eles não poderão ser consultados novamente.'}catch(error){form.elements.code.value='';$('[data-mfa-error]').textContent=message(error)}finally{delete form.dataset.saving;setBusy(form,false)}});
  $('[data-recovery-codes-dismiss]').addEventListener('click',()=>{$('[data-recovery-code-list]').textContent='';$('[data-recovery-codes]').hidden=true;if(showRecoveryCodesAfterEnrollment){showRecoveryCodesAfterEnrollment=false;closeAccountDialog(true);accountPage.classList.remove('rm-mfa-only');if(accountPage.parentElement===panel){host.append(accountPage);accountPage.hidden=true;setOpen(false)}void syncAfterAuthentication()}else closeAccountDialog(true)});
  $('[data-password-change]').addEventListener('submit',async event=>{event.preventDefault();const form=event.currentTarget;if(form.dataset.saving==='true')return;const newPassword=form.elements.newPassword.value,confirmation=form.elements.confirmPassword;confirmation.setCustomValidity(confirmation.value===newPassword?'':'As duas novas senhas precisam ser iguais.');if(!form.reportValidity())return;confirmation.setCustomValidity('');form.dataset.saving='true';setBusy(form,true);const feedback=$('[data-password-change-status]');feedback.textContent='';try{const result=await request('/identity/password/change',{method:'POST',body:JSON.stringify({currentPassword:form.elements.currentPassword.value,newPassword})});if(result?.changed!==true)throw Object.assign(new Error(),{code:'INVALID_RESPONSE'});form.reset();feedback.textContent='Senha atualizada. As outras sessões foram encerradas.'}catch(error){feedback.textContent=message(error)}finally{delete form.dataset.saving;setBusy(form,false)}});
  $('.rm-account-trigger').addEventListener('click', event => { if(current&&!mfaLocked&&!driverLinkRequired){openAccountPageOverlay(event.currentTarget);return;} setOpen(panel.hidden); });
  $('[data-close]').addEventListener('click', () => { if (current || offlineMode) setOpen(false); });
  $('[data-login]').addEventListener('submit', async event => {
    event.preventDefault(); const form = event.currentTarget; if (working || !form.reportValidity()) return;
    invalidateSessionReads();
    working = true; setBusy(form, true); $('[data-login-error]').textContent = ''; setStatus('Autenticando…');
    const data = new FormData(form); const password = data.get('password');
    try {
      const body = { email: String(data.get('email')).trim(), password: String(password), ...(data.get('mfaCode') ? { mfaCode: String(data.get('mfaCode')).trim() } : {}) };
      const result = await request('/identity/login', { method: 'POST', body: JSON.stringify(body) });
      invalidateSessionReads();
      csrf = result.csrfToken; form.elements.password.value = ''; form.elements.mfaCode.value = ''; $('[data-mfa-label]').hidden = true;
      if (!result.mfaEnrollmentRequired && Array.isArray(result.companies) && result.companies.length &&
          (result.companies.length > 1 || result.platformAdmin === true)) {
        pendingLoginCompanyId = result.companyId; pendingLoginPlatformAdmin = result.platformAdmin === true;
        presentLoginContext(result.companies, pendingLoginPlatformAdmin); return;
      }
      platformAdminContext = false; pendingLoginCompanyId = result.companyId || ''; pendingLoginPlatformAdmin = false;
      const session = await restore();
      if (!session) throw Object.assign(new Error(), { code: 'UNAUTHENTICATED' });
      if(session.mfaEnrollmentRequired){setOpen(true);$('[data-mfa-start]').focus()}else if(session.platformAdmin){platformAdminContext=true;showSession(session);$('[data-platform-admin-context]').hidden=false;setStatus('Contexto administrativo global · operação empresarial não selecionada');setOpen(true)}else{await syncAfterAuthentication();setOpen(false)}
    } catch (error) { if (error.code === 'MFA_REQUIRED') { $('[data-mfa-label]').hidden = false; form.elements.mfaCode.focus(); } else { form.elements.password.value = ''; form.elements.mfaCode.value = ''; $('[data-mfa-label]').hidden = true; } const loginMessage = error.status === 400 && error.code === 'INVALID_INPUT' && !String(data.get('mfaCode') || '').trim() ? 'Este servidor ainda não oferece login sem código da empresa. Peça ao operador para atualizar o serviço; não altere sua senha.' : message(error); $('[data-login-error]').textContent = loginMessage; setStatus('Não foi possível autenticar'); }
    finally { working = false; setBusy(form, false); }
  });
  $('[data-offline]').addEventListener('click', () => { invalidateSessionReads(); offlineMode = true; writeLocalMode(true); updateTriggerLabel(); const appRoot = applicationRoot(); if (appRoot) { appRoot.inert = false; appRoot.setAttribute('aria-hidden', 'false'); } host.dataset.gated = 'false'; setStatus('Sem conta do servidor · dados deste aparelho'); setOpen(false); });
  $('[data-switch]').addEventListener('submit', async event => {
    event.preventDefault(); const form = event.currentTarget; if (form.dataset.saving === 'true' || !form.reportValidity()) return;
    const selected = linkedCompanies.find(company => company.companyId === form.elements.companyId.value && company.canSwitch && !company.isActive);
    if (!selected) { $('[data-switch-error]').textContent = 'Selecione uma empresa ativa vinculada a esta conta.'; return; }
    linkedCompaniesRequestId += 1; linkedCompaniesLoad = null;
    invalidateSessionReads();
    form.dataset.saving = 'true'; setBusy(form, true); $('[data-switch-error]').textContent = '';
    try { await request('/identity/tenant', { method: 'POST', body: JSON.stringify({ companyId: selected.companyId }) }); invalidateSessionReads(); await restore(); await syncAfterAuthentication(); closeAccountDialog(true); requestedCompanySwitchId = ''; }
    catch (error) { $('[data-switch-error]').textContent = message(error); }
    finally { delete form.dataset.saving; setBusy(form, false); }
  });
  $('[data-logout]').addEventListener('click', async () => {
    const button = $('[data-logout]'); if (button.dataset.saving === 'true') return; button.dataset.saving = 'true'; button.disabled = true;
    invalidateSessionReads();
    try { await request('/identity/logout', { method: 'POST', body: '{}' }); invalidateSessionReads(); csrf = null; current = null; await window.RotaMotoSync?.clearSession?.().catch(() => {}); showSession(null); setOpen(true); }
    catch (error) { $('[data-account-error]').textContent = message(error); }
    finally { delete button.dataset.saving; button.disabled = false; }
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
      form.reset(); $('[data-invitation-result]').textContent = 'Convite aceito. Agora entre com seu email e senha.'; }
    catch (error) { form.elements.password.value = ''; $('[data-invitation-result]').textContent = message(error); }
    finally { setBusy(form, false); }
  });
  $('[data-accept-existing]').addEventListener('submit', async event => {
    event.preventDefault(); const form = event.currentTarget; if (form.dataset.accepting === 'true' || !form.reportValidity()) return; form.dataset.accepting='true'; setBusy(form, true);
    try { const result = await request('/identity/membership-invitations/accept-authenticated', { method: 'POST', body: JSON.stringify({ token: form.elements.token.value.trim() }) });
      linkedCompaniesRequestId += 1; linkedCompaniesLoad = null; linkedCompanies = [];
      form.reset(); $('[data-existing-invitation-result]').textContent = 'Convite aceito. Confirme a troca para ativar o vínculo autorizado.'; requestedCompanySwitchId = result.companyId; openAccountPanel('companies',{source:accountPage.querySelector('[data-account-open="invitation"]')}); }
    catch (error) { $('[data-existing-invitation-result]').textContent = message(error); } finally { delete form.dataset.accepting; setBusy(form, false); }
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
