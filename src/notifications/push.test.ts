import type * as Notifications from 'expo-notifications';

import { router } from 'expo-router';

import { openTarget, targetFromResponse } from './push';

jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn(), AndroidImportance: { HIGH: 4 } }));

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

const resp = (content: Record<string, unknown>, trigger: unknown) =>
  ({ notification: { request: { content: { data: content }, trigger } } }) as unknown as Notifications.NotificationResponse;

describe('bildirim hedefi', () => {
  it('iOS: APNs yükü trigger.payload içinde', () => {
    expect(targetFromResponse(resp({}, { type: 'push', payload: { kind: 'policy_expiring', screen: 'policy', id: 101 } }))).toEqual({ screen: 'policy', id: 101 });
  });
  it('Android: FCM data.body JSON metni', () => {
    const t = { type: 'push', remoteMessage: { data: { title: 'x', message: 'y', body: '{"kind":"payment","screen":"payments","id":null}' } } };
    expect(targetFromResponse(resp({}, t))).toEqual({ screen: 'payments', id: null });
  });
  it('Android: content.data (expo body çözümlemesi)', () => {
    expect(targetFromResponse(resp({ screen: 'policy', id: '7' }, { type: 'push' }))).toEqual({ screen: 'policy', id: 7 });
  });
  it('bozuk yük: hedef yok', () => {
    expect(targetFromResponse(resp({}, { type: 'push', remoteMessage: { data: { body: '{bozuk' } } }))).toEqual({ screen: null, id: null });
  });
  it('anket bildirimi ana ekrana değil ankete götürür', () => {
    openTarget('survey', 12);
    expect(router.push).toHaveBeenLastCalledWith({ pathname: '/survey/[id]', params: { id: '12' } });
    openTarget('survey', null);
    expect(router.push).toHaveBeenLastCalledWith({ pathname: '/survey/[id]', params: { id: '0' } });
  });
});
