/**
 * Site sayfası uygulamanın içinde: metin siteden okunur, uygulamanın yazı tipi ve temasıyla gösterilir.
 * Son okunan metin telefonda durur; internet yoksa o gösterilir ve tarihi yazılır.
 */
import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { ActivityIndicator, Linking, View } from 'react-native';

import { ProfileScreen } from '../../components/profile';
import { Button, Card, EmptyView, T } from '../../components/ui';
import { PAGES, pageForUrl } from '../../content/company';
import { colors } from '../../theme';
import { formatDate } from '../../utils/format';
import { readLocal, writeLocal } from '../../utils/localStore';
import { fetchPage, type Block, type Run } from '../../utils/webPage';

type Saved = { at: string; blocks: Block[] };

const browse = (url: string) => void WebBrowser.openBrowserAsync(url, { controlsColor: colors.navy, toolbarColor: colors.ivory }).catch(() => Linking.openURL(url));

function follow(url: string) {
  const own = pageForUrl(url);
  if (own) router.push({ pathname: '/about/[slug]', params: { slug: own.slug } });
  else if (/^https?:/i.test(url)) browse(url);
  else void Linking.openURL(url).catch(() => undefined);
}

function Runs({ runs, size = 15 }: { runs: Run[]; size?: number }) {
  return (
    <T size={size} style={{ flex: 1, lineHeight: Math.round(size * 1.6) }}>
      {runs.map((r, i) =>
        r.href || r.bold ? (
          <T
            key={i}
            size={size}
            weight={r.bold ? 'bold' : 'medium'}
            color={r.href ? colors.blue : colors.text}
            style={r.href ? { textDecorationLine: 'underline' } : undefined}
            {...(r.href ? { accessibilityRole: 'link' as const, onPress: () => follow(r.href!) } : {})}
          >
            {r.text}
          </T>
        ) : (
          r.text
        ),
      )}
    </T>
  );
}

function BlockView({ b, first }: { b: Block; first: boolean }) {
  if (b.type === 'h')
    return (
      <T weight="extrabold" size={b.level === 3 ? 17 : 19} accessibilityRole="header" style={{ lineHeight: 25, marginTop: first ? 0 : 14 }}>
        {b.text}
      </T>
    );
  if (b.type === 'li')
    return (
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <T weight="extrabold" size={15} color={colors.goldText} style={{ lineHeight: 24 }}>
          {b.n ? `${b.n}.` : '•'}
        </T>
        <Runs runs={b.runs} />
      </View>
    );
  if (b.type === 'row')
    return (
      <View style={{ gap: 2, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: colors.divider }}>
        <T weight="bold" size={15} style={{ lineHeight: 22 }}>
          {b.label}
        </T>
        <Runs runs={b.runs} size={14} />
      </View>
    );
  return (
    <View style={{ flexDirection: 'row' }}>
      <Runs runs={b.runs} />
    </View>
  );
}

export default function SitePageScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const page = PAGES.find((p) => p.slug === String(slug));
  const [saved] = useState(() => (page ? readLocal<Saved>(`sayfa-${page.slug}`) : null));
  const q = useQuery({
    queryKey: ['site-page', page?.slug],
    enabled: !!page,
    staleTime: 3_600_000,
    retry: 1,
    queryFn: async () => {
      const blocks = await fetchPage(page!.url);
      writeLocal(`sayfa-${page!.slug}`, { at: new Date().toISOString(), blocks } satisfies Saved);
      return blocks;
    },
  });

  if (!page) return <EmptyView title="Sayfa bulunamadı" />;

  const blocks = q.data ?? saved?.blocks;
  const old = !q.data && !!q.error && saved;
  const heading = blocks?.find((b) => b.type === 'h' && b.level === 1);
  const body = blocks?.filter((b) => b !== heading);

  return (
    <ProfileScreen title={heading?.type === 'h' ? heading.text : page.title} sub={old ? `İnternet bağlantısı yok. ${formatDate(saved.at.slice(0, 10))} tarihinde okunan metin gösteriliyor.` : undefined} refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
      {body ? (
        <Card style={{ gap: 12 }}>
          {body.map((b, i) => (
            <BlockView key={i} b={b} first={i === 0} />
          ))}
        </Card>
      ) : q.error ? (
        <Card style={{ gap: 14 }}>
          <T size={14} style={{ lineHeight: 21 }}>
            {(q.error as Error).message}
          </T>
          <Button label="Yeniden dene" icon="refresh" height={48} onPress={() => void q.refetch()} />
        </Card>
      ) : (
        <ActivityIndicator accessibilityLabel="Yükleniyor" color={colors.goldText} style={{ marginTop: 40 }} />
      )}
      {body || q.error ? <Button label="Tarayıcıda aç" icon="globe" variant="sand" height={48} onPress={() => browse(page.url)} /> : null}
    </ProfileScreen>
  );
}
