// Scene-specific choices and progress travel with the active renderer. The
// persistent page owns all menu elements, including on a direct scene bookmark.
export function connectSceneMenu(read, act) {
  const origin = location.origin;
  const sync = () => parent.postMessage({type: 'era-menu', menu: read()}, origin);
  addEventListener('message', async event => {
    if (event.source !== parent || event.origin !== origin || event.data?.type !== 'era-menu-command') return;
    const {action, value} = event.data;
    await act(action, value);
    sync();
  });
  sync();
  return sync;
}
