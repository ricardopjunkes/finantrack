export function AIConsent({
  remote,
  consent,
  setConsent,
}: {
  remote: boolean;
  consent: boolean;
  setConsent: (value: boolean) => void;
}) {
  return remote ? (
    <label className="error-message ai-remote-consent">
      <input
        type="checkbox"
        checked={consent}
        onChange={(e) => setConsent(e.target.checked)}
      />{' '}
      Autorizo enviar esta mensagem, histórico e dados recuperados, ou este
      documento, ao Gemini. No plano gratuito, o conteúdo pode ser usado para
      melhorar produtos. Evite dados financeiros pessoais; use apenas conteúdo
      que você autoriza compartilhar.
    </label>
  ) : null;
}
