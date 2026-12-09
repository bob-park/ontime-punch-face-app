import { createContext, useEffect, useMemo, useRef, useState } from 'react';

import { Alert } from 'react-native';

import { TokenResponse, makeRedirectUri, refreshAsync } from 'expo-auth-session';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';

import { useQueryClient } from '@tanstack/react-query';

import { setUnauthorizedHandler } from '@/shared/api';
import dayjs from '@/shared/dayjs';
import { useStore } from '@/shared/store/rootStore';
import { isAuthFailure, isManagerOrAbove } from '@/utils/auth';
import delay from '@/utils/delay';

import { useTranslation } from 'react-i18next';

const KEY_ID_TOKEN = 'idToken';
const KEY_ACCESS_TOKEN = 'accessToken';
const KEY_REFRESH_TOKEN = 'refreshToken';
const KEY_EXPIRED_AT = 'expiredAt';

// 인증 실패가 아닌 오류(네트워크 끊김 등)로 실패했을 때 다시 시도하는 간격
const RETRY_INTERVAL_MS = 30_000;

WebBrowser.maybeCompleteAuthSession();

export type UserRole = 'ROLE_ADMIN' | 'ROLE_MANAGER' | 'ROLE_USER';

export interface User {
  id: string;
  userId: string;
  username: string;
  role: UserRole;
}

export interface UserInfo {
  sub: string;
  userId: string;
  name: string;
  email: string;
  role: UserRole;
}

const { host, clientId, clientSecret } = Constants.expoConfig?.extra?.auth ?? {};
const scheme = Constants.expoConfig?.scheme;

const END_SESSION_ENDPOINT = `${host}/connect/logout`;

export const discovery = {
  authorizationEndpoint: `${host}/oauth2/authorize`,
  tokenEndpoint: `${host}/oauth2/token`,
  revocationEndpoint: `${host}/oauth2/revoke`,
  userInfoEndpoint: `${host}/userinfo`,
};

export const redirectUri = makeRedirectUri({
  scheme: (scheme as string) || 'ontimepunchface',
  path: 'callback',
});

interface AuthContextProps {
  userinfo?: UserInfo;
  accessToken: string;
  refreshToken?: string;
  isLoggedIn: boolean;
  isManager: boolean;
  sessionExpired: boolean;
  onLoggedIn: (token: TokenResponse) => void;
  onLogout: () => void;
}

export const AuthContext = createContext<AuthContextProps>({
  accessToken: '',
  isLoggedIn: false,
  isManager: false,
  sessionExpired: false,
  onLoggedIn: () => {},
  onLogout: () => {},
});

async function fetchUserInfo(accessToken: string) {
  const response = await fetch(discovery.userInfoEndpoint, { headers: { Authorization: `Bearer ${accessToken}` } });

  if (!response.ok) {
    throw Object.assign(new Error('userinfo failed'), { response: { status: response.status } });
  }

  return (await response.json()) as UserInfo;
}

export default function AuthProvider({ children }: Readonly<{ children: React.ReactNode }>) {
  // ref
  const lastRefreshAtRef = useRef<number>(0);

  // state
  const [sessionExpired, setSessionExpired] = useState<boolean>(false);
  const [retryTick, setRetryTick] = useState<number>(0);
  const [expiredAt, setExpiredAt] = useState<Date>();
  const [idToken, setIdToken] = useState<string>();
  const [accessToken, setAccessToken] = useState<string>('');
  const [refreshToken, setRefreshToken] = useState<string>();

  // store
  const userinfo = useStore((store) => store.userinfo);
  const isLoggedIn = useStore((store) => store.isLoggedIn);
  const loggedIn = useStore((store) => store.loggedIn);
  const loggedOut = useStore((store) => store.loggedOut);
  const setPin = useStore((store) => store.setPin);

  // hooks
  const { t } = useTranslation();

  // queries
  const queryClient = useQueryClient();

  // useEffect
  useEffect(() => {
    loadAuth();
  }, []);

  useEffect(() => {
    if (!accessToken) {
      return;
    }

    let retryId: ReturnType<typeof setTimeout> | undefined;

    fetchUserInfo(accessToken)
      .then((userinfo) => {
        loggedIn(userinfo);

        loadAuth();
      })
      .catch((err) => {
        console.error(err);

        // 공용 태블릿이 밤새 켜져 있으므로, 서버가 인증 실패라고 답한 경우에만 세션을 끝낸다
        if (!isAuthFailure(err)) {
          retryId = setTimeout(() => setRetryTick((tick) => tick + 1), RETRY_INTERVAL_MS);
          return;
        }

        refreshToken ? handleRefreshAccessToken(refreshToken) : handleExpireSession();
      });

    return () => clearTimeout(retryId);
  }, [accessToken, refreshToken, retryTick]);

  useEffect(() => {
    if (!expiredAt) {
      return;
    }

    const intervalId = setInterval(() => {
      if (dayjs(expiredAt).subtract(10, 'minute').isBefore(dayjs())) {
        refreshToken && handleRefreshAccessToken(refreshToken);
      }
    }, 1_000);

    return () => {
      intervalId && clearInterval(intervalId);
    };
  }, [expiredAt, refreshToken]);

  // 요청이 401 로 실패하면 만료 타이머를 기다리지 않고 갱신한다
  useEffect(() => {
    setUnauthorizedHandler(() => refreshToken && handleRefreshAccessToken(refreshToken));

    return () => setUnauthorizedHandler(undefined);
  }, [refreshToken]);

  const handleLogout = async () => {
    const redirectUri = makeRedirectUri({
      scheme: (scheme as string) || 'ontimepunchface',
      path: 'login',
    });

    const endSessionUrl = `${END_SESSION_ENDPOINT}?id_token_hint=${idToken}&post_logout_redirect_uri=${redirectUri}`;

    await WebBrowser.openAuthSessionAsync(endSessionUrl, redirectUri, {
      preferEphemeralSession: true,
    }).then(handleClearSession);
  };

  // 사용자가 누른 로그아웃: 공용 태블릿이 실수로 잠기지 않도록 한 번 확인한다
  const handleConfirmLogout = () => {
    Alert.alert(t('common.logoutConfirmTitle'), t('common.logoutConfirmMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.logout'), style: 'destructive', onPress: handleLogout },
    ]);
  };

  const handleClearSession = async () => {
    await Promise.all([
      SecureStore.deleteItemAsync(KEY_ID_TOKEN),
      SecureStore.deleteItemAsync(KEY_ACCESS_TOKEN),
      SecureStore.deleteItemAsync(KEY_REFRESH_TOKEN),
      SecureStore.deleteItemAsync(KEY_EXPIRED_AT),
    ]);

    loggedOut();
    // PIN 을 잊었을 때의 초기화 방법: 로그아웃하면 PIN 도 지운다
    setPin(undefined);
    setIdToken(undefined);
    setAccessToken('');
    setRefreshToken(undefined);
    setExpiredAt(undefined);
  };

  // 자동 로그아웃: 아무도 보고 있지 않을 수 있으므로 브라우저(end-session)를 열지 않는다
  const handleExpireSession = async () => {
    await handleClearSession();
    setSessionExpired(true);
  };

  const handleRefreshAccessToken = (refreshToken: string) => {
    if (Date.now() - lastRefreshAtRef.current < RETRY_INTERVAL_MS) {
      return;
    }

    lastRefreshAtRef.current = Date.now();

    refreshAsync({ refreshToken, clientId, clientSecret }, discovery)
      .then(async (data) => {
        await handleLoggedIn(data);

        loadAuth();
      })
      .catch((err) => {
        console.error(err);

        isAuthFailure(err) && handleExpireSession();
      });
  };

  const loadAuth = () => {
    Promise.all([
      SecureStore.getItemAsync(KEY_EXPIRED_AT).then((data) => {
        if (!data) {
          return;
        }

        return dayjs(data).toDate();
      }),
      SecureStore.getItemAsync(KEY_ID_TOKEN).then((data) => {
        if (!data) {
          return;
        }

        return data;
      }),
      SecureStore.getItemAsync(KEY_ACCESS_TOKEN).then((data) => {
        if (!data) {
          return;
        }

        return data;
      }),
      SecureStore.getItemAsync(KEY_REFRESH_TOKEN).then((data) => {
        if (!data) {
          return;
        }

        return data;
      }),
    ]).then(([expiredAt, idToken, accessToken, refreshToken]) => {
      // 네트워크 없이 앱이 다시 켜져도, 토큰과 저장된 계정이 있으면 로그인 화면을 거치지 않는다.
      // 계정 정보는 곧바로 서버에서 다시 확인하고, 인증 실패면 그때 세션을 끝낸다
      const saved = useStore.getState().userinfo;
      accessToken && saved && !useStore.getState().isLoggedIn && loggedIn(saved);

      setExpiredAt(expiredAt);
      setIdToken(idToken);
      setAccessToken(accessToken || '');
      setRefreshToken(refreshToken);
    });
  };

  const handleLoggedIn = (token: TokenResponse) => {
    const unixtimestamp = (token.expiresIn || 0) + token.issuedAt;

    // 저장이 끝난 뒤에 이어서 읽을 수 있도록 promise 를 돌려준다
    return Promise.all([
      SecureStore.setItemAsync(KEY_ID_TOKEN, token.idToken || ''),
      SecureStore.setItemAsync(KEY_ACCESS_TOKEN, token.accessToken),
      SecureStore.setItemAsync(KEY_REFRESH_TOKEN, token.refreshToken || ''),
      SecureStore.setItemAsync(KEY_EXPIRED_AT, dayjs.unix(unixtimestamp).toISOString()),
    ]).then(async () => {
      setSessionExpired(false);
      setIdToken(token.idToken);
      setAccessToken(token.accessToken);
      setRefreshToken(token.refreshToken);
      setExpiredAt(dayjs.unix(unixtimestamp).toDate());

      queryClient.clear();

      await delay(1_000);
    });
  };

  // memorize
  const memorizeValue = useMemo<AuthContextProps>(
    () => ({
      isLoggedIn,
      isManager: isManagerOrAbove(userinfo?.role),
      sessionExpired,
      userinfo,
      accessToken,
      refreshToken,
      onLoggedIn: handleLoggedIn,
      onLogout: handleConfirmLogout,
    }),
    [userinfo, accessToken, refreshToken, isLoggedIn, sessionExpired, t],
  );

  return <AuthContext value={memorizeValue}>{children}</AuthContext>;
}
