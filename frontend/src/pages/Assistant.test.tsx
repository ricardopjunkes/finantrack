// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { it, expect, vi } from 'vitest';
import { Assistant } from './Assistant';
import { apiRequest } from '../services/transactionsApi';
vi.mock('../services/transactionsApi', () => ({ apiRequest: vi.fn() }));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
it('mostra histórico e renderiza Markdown sem scripts, imagens ou links ativos', async () => {
  vi.mocked(apiRequest).mockImplementation(async (path) =>
    path.includes('conversations/')
      ? {
          messages: [
            {
              role: 'assistant',
              content:
                '**Teste** <script>alert(1)</script> ![x](https://evil.test/tracker) [link](javascript:alert(1))',
            },
          ],
        }
      : path === '/ai/conversations'
        ? [{ id: 'test', title: 'Conversa' }]
        : [],
  );
  const div = document.createElement('div');
  document.body.append(div);
  const root = createRoot(div);
  try {
    await act(async () => root.render(<Assistant />));
    const select = div.querySelector('select')!;
    await act(async () => {
      select.value = 'test';
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(div.querySelector('script')).toBeNull();
    expect(div.querySelector('img')).toBeNull();
    expect(div.querySelector('a')).toBeNull();
    expect(div.textContent).toContain('Teste');
    await act(async () => {
      Array.from(div.querySelectorAll('button'))
        .find((b) => b.textContent === 'Nova conversa')!
        .click();
    });
    expect(div.querySelectorAll('.ai-message')).toHaveLength(0);
  } finally {
    await act(async () => root.unmount());
    div.remove();
    vi.resetAllMocks();
  }
});
