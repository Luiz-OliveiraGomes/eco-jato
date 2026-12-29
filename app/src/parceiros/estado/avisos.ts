import { isRunningInExpoGo } from 'expo';
import * as BackgroundTask from 'expo-background-task';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { router, type Href } from 'expo-router';
import * as TaskManager from 'expo-task-manager';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { redeDaEmpresa } from '@/estado/servidor';
import { aoLer, parceiroAtual, useSessao } from '@/estado/sessao';
import { trabalho } from './trabalho';
import { marcarVistos, useAvisos } from './vistos';

export const podeAvisar = true;
const TAREFA = 'ecojato.convites', CANAL = 'convites';
/** O aviso na hora precisa do aplicativo instalado e do projeto criado na Expo. Sem isso, o celular confere sozinho. */
// `Constants.executionEnvironment` não serve: o Expo Go 58 responde "bare".
const noExpoGo = isRunningInExpoGo();
const projeto: string | undefined = noExpoGo ? undefined : (Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId);

Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }) });

/** Com o aplicativo fechado: pergunta ao servidor e mostra só o que for novo. */
export async function conferirNovidades() {
  await Promise.all([aoLer(useSessao), aoLer(useAvisos)]);
  const eu = parceiroAtual();
  if (!eu || !useAvisos.getState().ligado) return;
  for (const n of marcarVistos(await trabalho.inicio(eu))) {
    await Notifications.scheduleNotificationAsync({ content: { title: n.titulo, body: n.texto, sound: true, data: { rota: n.rota } }, trigger: Platform.OS === 'android' ? { channelId: CANAL } : null });
  }
}
// Precisa existir antes de qualquer tela: o sistema chama a tarefa sem abrir nenhuma.
TaskManager.defineTask(TAREFA, async () => {
  try {
    // Com a tela aberta, ela mesma se atualiza.
    if (AppState.currentState !== 'active') await conferirNovidades();
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

async function registrar() {
  if (projeto) {
    try {
      const { data } = await Notifications.getExpoPushTokenAsync({ projectId: projeto });
      await redeDaEmpresa.aparelho(data);
      useAvisos.setState({ endereco: data });
      if (await TaskManager.isTaskRegisteredAsync(TAREFA)) await BackgroundTask.unregisterTaskAsync(TAREFA);
      return;
    } catch { /* Sem o aviso na hora, vale a conferência de tempos em tempos. */ }
  }
  await BackgroundTask.registerTaskAsync(TAREFA, { minimumInterval: 15 });
}
/** Falso: o celular não deixou. */
export async function ligarAvisos(): Promise<boolean> {
  // No Android, o pedido de permissão só aparece depois de existir um canal.
  if (Platform.OS === 'android') {
    try { await Notifications.setNotificationChannelAsync(CANAL, { name: 'Convites e visitas', importance: AndroidImportance.HIGH }); }
    // O Expo Go 58 falha ao criar canais (expo/expo#53907). Sem o nosso, o aviso sai pelo canal reserva da biblioteca.
    catch (e) { if (!noExpoGo) throw e; }
  }
  const { granted } = await Notifications.requestPermissionsAsync();
  if (!granted) return false;
  await registrar();
  useAvisos.setState({ ligado: true });
  return true;
}
export async function desligarAvisos() {
  const { endereco } = useAvisos.getState();
  if (endereco) await redeDaEmpresa.tirarAparelho(endereco);
  if (await TaskManager.isTaskRegisteredAsync(TAREFA)) await BackgroundTask.unregisterTaskAsync(TAREFA);
  useAvisos.setState({ ligado: false, endereco: null });
}
/** Ao abrir: refaz o registro, que o sistema pode ter trocado, e leva à tela do aviso tocado. */
export function useAvisosDoCelular() {
  useEffect(() => {
    void aoLer(useAvisos).then(async () => { if (useAvisos.getState().ligado && (await Notifications.getPermissionsAsync()).granted) await registrar(); }).catch(() => undefined);
    const abrir = (r: Notifications.NotificationResponse | null) => {
      const rota = r?.notification.request.content.data?.rota;
      if (typeof rota !== 'string' || !rota.startsWith('/parceiro')) return;
      Notifications.clearLastNotificationResponse();
      router.navigate(rota as Href);
    };
    abrir(Notifications.getLastNotificationResponse());
    const ouvindo = Notifications.addNotificationResponseReceivedListener(abrir);
    return () => ouvindo.remove();
  }, []);
}
