import { useAIConsent } from '../hooks/useAIConsent';
import { AIConsent } from '../components/AIConsent';
import { AIConnections } from '../components/AIConnections';
import { AIDocuments } from '../components/AIDocuments';
import { useCallback, useEffect, useState } from 'react';
import Markdown from 'react-markdown';
import { apiRequest } from '../services/transactionsApi';
type ChatMessage = { role: string; content: string };
export function Assistant() {
  const consent = useAIConsent();
  const [conversations, setConversations] = useState<
    { id: string; title: string }[]
  >([]);
  const [id, setId] = useState<string>();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const refresh = useCallback(
    () =>
      apiRequest<typeof conversations>('/ai/conversations')
        .then(setConversations)
        .catch((e) => setError(e.message)),
    [],
  );
  useEffect(() => {
    void refresh();
  }, [refresh]);
  async function send() {
    if (!text.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await apiRequest<{
        conversationId: string;
        content: string;
      }>(
        '/ai/chat',
        'POST',
        { message: text, conversationId: id, remoteConsent: consent.consent },
        undefined,
        130000,
      );
      setId(result.conversationId);
      setMessages([
        ...messages,
        { role: 'user', content: text },
        { role: 'assistant', content: result.content },
      ]);
      setText('');
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Falha na IA.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <section className="panel ai-chat">
        <h1>Assistente IA</h1>
        <AIConsent {...consent} />
        <p>
          Análises informativas com dados da sua conta. IA pode errar; confira
          as fontes.{' '}
          {consent.remote
            ? 'Provedor remoto: Gemini. O envio exige a autorização acima.'
            : 'O modelo inicial é local e precisa ser configurado.'}
        </p>
        <div className="ai-controls">
          <button
            className="secondary-button"
            disabled={busy}
            onClick={() => {
              setId(undefined);
              setMessages([]);
              setError('');
            }}
          >
            Nova conversa
          </button>
          <label>
            Histórico{' '}
            <select
              aria-label="Histórico de conversas"
              disabled={busy}
              value={id || ''}
              onChange={async (e) => {
                const value = e.target.value;
                if (!value) {
                  setId(undefined);
                  setMessages([]);
                  return;
                }
                setBusy(true);
                try {
                  const result = await apiRequest<{ messages: ChatMessage[] }>(
                    '/ai/conversations/' + value,
                  );
                  setId(value);
                  setMessages(result.messages);
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'Erro');
                } finally {
                  setBusy(false);
                }
              }}
            >
              <option value="">Nova conversa</option>
              {conversations.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="ai-messages" role="log" aria-label="Mensagens">
          {messages.map((m, i) => (
            <article key={i} className={'ai-message ' + m.role}>
              <strong>{m.role === 'user' ? 'Você' : 'Assistente'}</strong>
              <Markdown
                skipHtml
                components={{
                  a: ({ children }) => <span>{children}</span>,
                  img: () => null,
                }}
              >
                {m.content}
              </Markdown>
            </article>
          ))}
        </div>
        {busy && <p role="status">Consultando dados e processando…</p>}
        {error && (
          <p className="error-message" role="alert">
            {error}
          </p>
        )}
        <div className="ai-controls">
          {[
            'Quanto gastei neste mês?',
            'Qual categoria possui mais despesas?',
            'Qual é o progresso das minhas metas?',
          ].map((q) => (
            <button
              key={q}
              className="secondary-button"
              disabled={busy}
              onClick={() => setText(q)}
            >
              {q}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <label htmlFor="ai-message">Sua pergunta</label>
          <textarea
            id="ai-message"
            maxLength={2000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            disabled={busy}
            required
          />
          <button className="primary-button" disabled={busy || !text.trim()}>
            Enviar
          </button>
        </form>
      </section>
      <AIDocuments />
      <AIConnections />
    </>
  );
}
