import { routePartykitRequest } from 'partyserver';
import { WerewolfRoom } from './room';

export { WerewolfRoom };

export type Env = {
  WerewolfRoom: DurableObjectNamespace<WerewolfRoom>;
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    return (
      (await routePartykitRequest(request, env)) ||
      new Response('Not Found', { status: 404 })
    );
  },
} satisfies ExportedHandler<Env>;
