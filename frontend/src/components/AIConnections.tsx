import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../services/transactionsApi';
export function AIConnections() {
  const [tokens, setTokens] = useState<{ id: string; expiresAt: string }[]>([]),
    [secret, setSecret] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const refresh = useCallback(
    () =>
      apiRequest<typeof tokens>('/ai/access-tokens')
        .then(setTokens)
        .catch((e) => setError(e.message)),
    [],
  );
  useEffect(() => {
    void refresh();
  }, [refresh]);
  return (
    <section className="panel ai-chat">
      <h2>Conexões MCP e n8n</h2>
      <p>
        Um token permite consultar seus dados financeiros por sete dias.
        Compartilhe somente com clientes locais ou ambientes que você autoriza.
        Nenhum dado é enviado automaticamente.
      </p>
      <button
        className="secondary-button"
        disabled={busy}
        onClick={async () => {
          if (
            !confirm(
              'Autorizar acesso de leitura aos seus dados por sete dias? Guarde o token em um cliente confiável.',
            )
          )
            return;
          setBusy(true);
          try {
            const result = await apiRequest<{ token: string }>(
              '/ai/access-tokens',
              'POST',
              {},
            );
            setSecret(result.token);
            await refresh();
          } catch (e) {
            setError(e instanceof Error ? e.message : 'Erro');
          } finally {
            setBusy(false);
          }
        }}
      >
        Gerar token de leitura
      </button>
      {secret && (
        <div>
          <p>Copie agora; o servidor guarda apenas o hash.</p>
          <input
            aria-label="Token de leitura gerado"
            readOnly
            type="password"
            value={secret}
          />
          <button className="secondary-button" onClick={() => setSecret('')}>
            Ocultar e descartar da tela
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="error-message">
          {error}
        </p>
      )}
      <ul>
        {tokens.map((t) => (
          <li key={t.id}>
            Expira em {new Date(t.expiresAt).toLocaleDateString('pt-BR')}{' '}
            <button
              className="secondary-button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await apiRequest('/ai/access-tokens/' + t.id, 'DELETE');
                  setSecret('');
                  await refresh();
                } catch (e) {
                  setError(e instanceof Error ? e.message : 'Erro');
                } finally {
                  setBusy(false);
                }
              }}
            >
              Revogar acesso
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
