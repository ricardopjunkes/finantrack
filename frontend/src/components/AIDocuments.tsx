import { useAIConsent } from '../hooks/useAIConsent';
import { AIConsent } from './AIConsent';
import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../services/transactionsApi';
export function AIDocuments() {
  const consent = useAIConsent();
  const [rows, setRows] = useState<{ id: string; name: string }[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const refresh = useCallback(
    () =>
      apiRequest<typeof rows>('/ai/documents')
        .then(setRows)
        .catch((e) => setError(e.message)),
    [],
  );
  useEffect(() => {
    void refresh();
  }, [refresh]);
  return (
    <section className="panel ai-chat">
      <h2>Documentos do assistente</h2>
      <AIConsent {...consent} />
      <p>
        PDF textual, TXT ou Markdown. Até 1 MB e 50 mil caracteres. Os trechos
        são processados pelo provedor configurado, com autorização quando
        remoto. Limite: 200 trechos por conta.
      </p>
      <label>
        Adicionar documento
        <input
          type="file"
          accept=".pdf,.txt,.md"
          disabled={busy}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            if (file.size > 1000000) {
              setError('Arquivo excede 1 MB.');
              return;
            }
            setBusy(true);
            setError('');
            try {
              const bytes = new Uint8Array(await file.arrayBuffer());
              let data = '';
              for (const byte of bytes) data += String.fromCharCode(byte);
              await apiRequest(
                '/ai/documents',
                'POST',
                {
                  name: file.name,
                  base64: btoa(data),
                  remoteConsent: consent.consent,
                },
                undefined,
                60000,
              );
              await refresh();
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Falha no upload.');
            } finally {
              setBusy(false);
              e.target.value = '';
            }
          }}
        />
      </label>
      {busy && <p role="status">Extraindo texto e criando embeddings…</p>}
      {error && (
        <p role="alert" className="error-message">
          {error}
        </p>
      )}
      <ul>
        {rows.map((row) => (
          <li key={row.id}>
            {row.name}{' '}
            <button
              className="secondary-button"
              disabled={busy}
              onClick={async () => {
                if (!confirm('Excluir documento e seus embeddings?')) return;
                setBusy(true);
                try {
                  await apiRequest('/ai/documents/' + row.id, 'DELETE');
                  await refresh();
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'Falha');
                } finally {
                  setBusy(false);
                }
              }}
            >
              Excluir
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
