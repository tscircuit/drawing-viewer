import { expect, test } from "bun:test"
import { assembly, RootCircuit } from "@tscircuit/core"
import { resolveAssemblySceneParts } from "../lib/utils/resolve-drawing-scene"

test("retains nested subcircuit holes and cutouts on multi-board assembly scene parts", async () => {
  const plainCircuit = new RootCircuit()
  plainCircuit.add(
    <assembly.device name="device">
      <board name="carrier" width={30} height={20} pcbX={0} pcbY={0} />
      <board name="daughter" width={12} height={10} pcbX={0} pcbY={0} />
    </assembly.device>,
  )
  await plainCircuit.renderUntilSettled()

  const directCircuit = new RootCircuit()
  directCircuit.add(
    <assembly.device name="device">
      <board name="carrier" width={30} height={20} pcbX={0} pcbY={0}>
        <hole diameter={4} pcbX={3} pcbY={2} />
        <cutout shape="rect" width={4} height={3} pcbX={-4} pcbY={0} />
      </board>
      <board name="daughter" width={12} height={10} pcbX={0} pcbY={0} />
    </assembly.device>,
  )
  await directCircuit.renderUntilSettled()

  const nestedCircuit = new RootCircuit()
  nestedCircuit.add(
    <assembly.device name="device">
      <board name="carrier" width={30} height={20} pcbX={0} pcbY={0}>
        <group name="outer" subcircuit>
          <group name="inner" subcircuit>
            <hole diameter={4} pcbX={3} pcbY={2} />
            <cutout shape="rect" width={4} height={3} pcbX={-4} pcbY={0} />
          </group>
        </group>
      </board>
      <board name="daughter" width={12} height={10} pcbX={0} pcbY={0} />
    </assembly.device>,
  )
  await nestedCircuit.renderUntilSettled()

  const nestedJson = nestedCircuit.getCircuitJson().reverse()
  const [plainParts, directParts, nestedParts] = await Promise.all([
    resolveAssemblySceneParts(plainCircuit.getCircuitJson()),
    resolveAssemblySceneParts(directCircuit.getCircuitJson()),
    resolveAssemblySceneParts(nestedJson),
  ])

  expect(nestedParts).toHaveLength(2)
  const nestedCarrier = nestedParts.find(
    (part) => part.pcb_board_id === directParts[0]?.pcb_board_id,
  )
  const nestedDaughter = nestedParts.find(
    (part) => part.pcb_board_id === directParts[1]?.pcb_board_id,
  )
  expect(nestedCarrier?.drawCalls).toEqual(directParts[0]?.drawCalls)
  expect(nestedCarrier?.drawCalls).not.toEqual(plainParts[0]?.drawCalls)
  expect(nestedDaughter?.drawCalls).toEqual(plainParts[1]?.drawCalls)
})
