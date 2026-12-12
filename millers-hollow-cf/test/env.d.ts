declare namespace Cloudflare {
  interface Env {
    WerewolfRoom: DurableObjectNamespace<import('../src/server/room').WerewolfRoom>;
  }
  interface GlobalProps {
    mainModule: typeof import('../src/server/index');
  }
}
