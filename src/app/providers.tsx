'use client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createDOMRenderer, FluentProvider, RendererProvider, renderToStyleElements, SSRProvider } from '@fluentui/react-components';
import { useServerInsertedHTML } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { teamworkTheme } from '@/design/theme';

// Same arrangement as A3 Online: the Griffel renderer is created once per request, and
// useServerInsertedHTML ships its rules inside the SSR HTML so the page arrives styled.
export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } } }));
  const [renderer] = useState(() => createDOMRenderer());
  useServerInsertedHTML(() => {
    const elements = renderToStyleElements(renderer);
    // Each flush must carry only rules added since the last one. Without this reset every flush
    // re-emits the whole stylesheet (Griffel warns about duplicate rules on hydration).
    renderer.stylesheets = {};
    return elements;
  });

  return (
    <RendererProvider renderer={renderer}>
      <SSRProvider>
        <FluentProvider theme={teamworkTheme} style={{ background: 'transparent' }}>
          <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
        </FluentProvider>
      </SSRProvider>
    </RendererProvider>
  );
}
