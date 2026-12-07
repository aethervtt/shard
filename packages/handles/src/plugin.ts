import { PostUpdate } from '@aethervtt/shard-core'
import { registerShaders, Shaders } from '@aethervtt/shard-render'
import { definePlugin } from '@aethervtt/shard-runtime'
import { TransformSystems } from '@aethervtt/shard-transform'
import { HANDLE_SHADERS, Handles, syncHandles } from './draw'

/**
 * On-object handles (0140): `world.resource(Handles).draw(camera, list)` each frame shows them;
 * `hitHandles` and `dragHandle` read the pointer against the same list. Needs `forwardPlugin`
 * (render/forward), whose outline pass draws their rims and their faint fill behind walls.
 */
export const handlesPlugin = definePlugin({
  name: 'handles',
  dependencies: ['render/forward', 'core/transform'],
  provides: [Handles],
  build(app) {
    app.world.initResource(Handles)
    app.addSystems(PostUpdate, syncHandles.before(TransformSystems))
  },
  ready(app) {
    registerShaders(app.world.resource(Shaders), HANDLE_SHADERS)
  },
})
