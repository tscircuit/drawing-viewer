import type { CircuitJson } from "circuit-json"

export function selectAssemblyBoardElements(
  circuitJson: CircuitJson,
  pcbBoardId: string,
): CircuitJson {
  let boardCount = 0
  let targetBoardSubcircuitId: string | undefined
  let foundTargetBoard = false
  const otherBoardSubcircuits: Record<string, boolean> = Object.create(null)

  for (const element of circuitJson) {
    if (element.type !== "pcb_board") continue
    boardCount++
    if (element.pcb_board_id === pcbBoardId) {
      foundTargetBoard = true
      targetBoardSubcircuitId = element.subcircuit_id
    } else if (element.subcircuit_id) {
      otherBoardSubcircuits[element.subcircuit_id] = true
    }
  }
  if (!foundTargetBoard) return []

  const ownedGroupIds: Record<string, boolean> = Object.create(null)
  const ownedSubcircuitIds: Record<string, boolean> = Object.create(null)
  const foreignGroupIds: Record<string, boolean> = Object.create(null)
  const foreignSubcircuitIds: Record<string, boolean> = Object.create(null)

  if (targetBoardSubcircuitId) {
    ownedSubcircuitIds[targetBoardSubcircuitId] = true
  }
  for (const subId of Object.keys(otherBoardSubcircuits)) {
    foreignSubcircuitIds[subId] = true
  }

  let changed = true
  while (changed) {
    changed = false
    for (const element of circuitJson) {
      if (element.type !== "source_group") continue
      const groupId = element.source_group_id
      const subId = element.subcircuit_id
      const parentGroupId = element.parent_source_group_id
      const parentSubId = element.parent_subcircuit_id

      if (subId && otherBoardSubcircuits[subId]) {
        if (!foreignGroupIds[groupId]) {
          foreignGroupIds[groupId] = true
          changed = true
        }
        continue
      }

      const parentIsForeign =
        (parentGroupId && foreignGroupIds[parentGroupId]) ||
        (parentSubId && foreignSubcircuitIds[parentSubId])
      if (
        parentIsForeign &&
        subId !== targetBoardSubcircuitId &&
        !ownedGroupIds[groupId]
      ) {
        if (!foreignGroupIds[groupId]) {
          foreignGroupIds[groupId] = true
          changed = true
        }
        if (subId && !foreignSubcircuitIds[subId]) {
          foreignSubcircuitIds[subId] = true
          changed = true
        }
        continue
      }

      const matchesOwned =
        (subId && ownedSubcircuitIds[subId]) ||
        ownedGroupIds[groupId] ||
        (parentGroupId && ownedGroupIds[parentGroupId]) ||
        (parentSubId && ownedSubcircuitIds[parentSubId])
      if (matchesOwned) {
        if (!ownedGroupIds[groupId]) {
          ownedGroupIds[groupId] = true
          changed = true
        }
        if (subId && !ownedSubcircuitIds[subId]) {
          ownedSubcircuitIds[subId] = true
          changed = true
        }
      }
    }
  }

  const ownedSourceComponentIds: Record<string, boolean> = Object.create(null)
  const foreignSourceComponentIds: Record<string, boolean> = Object.create(null)
  for (const element of circuitJson) {
    if (element.type !== "source_component") continue
    const rec = element as {
      source_component_id: string
      source_group_id?: string
      subcircuit_id?: string
    }
    if (
      (rec.source_group_id && foreignGroupIds[rec.source_group_id]) ||
      (rec.subcircuit_id && foreignSubcircuitIds[rec.subcircuit_id])
    ) {
      foreignSourceComponentIds[rec.source_component_id] = true
    } else if (
      (rec.source_group_id && ownedGroupIds[rec.source_group_id]) ||
      (rec.subcircuit_id && ownedSubcircuitIds[rec.subcircuit_id])
    ) {
      ownedSourceComponentIds[rec.source_component_id] = true
    }
  }

  const ownedPcbGroupIds: Record<string, boolean> = Object.create(null)
  const foreignPcbGroupIds: Record<string, boolean> = Object.create(null)
  let groupChanged = true
  while (groupChanged) {
    groupChanged = false
    for (const element of circuitJson) {
      if (element.type !== "pcb_group") continue
      const rec = element as {
        pcb_group_id: string
        pcb_board_id?: string
        parent_pcb_group_id?: string
        source_group_id?: string
        subcircuit_id?: string
      }
      if (
        ownedPcbGroupIds[rec.pcb_group_id] ||
        foreignPcbGroupIds[rec.pcb_group_id]
      ) {
        continue
      }
      if (rec.pcb_board_id) {
        if (rec.pcb_board_id === pcbBoardId) {
          ownedPcbGroupIds[rec.pcb_group_id] = true
        } else {
          foreignPcbGroupIds[rec.pcb_group_id] = true
        }
        groupChanged = true
      } else if (
        (rec.source_group_id && foreignGroupIds[rec.source_group_id]) ||
        (rec.subcircuit_id && foreignSubcircuitIds[rec.subcircuit_id]) ||
        (rec.parent_pcb_group_id && foreignPcbGroupIds[rec.parent_pcb_group_id])
      ) {
        foreignPcbGroupIds[rec.pcb_group_id] = true
        groupChanged = true
      } else if (
        (rec.source_group_id && ownedGroupIds[rec.source_group_id]) ||
        (rec.subcircuit_id && ownedSubcircuitIds[rec.subcircuit_id]) ||
        (rec.parent_pcb_group_id && ownedPcbGroupIds[rec.parent_pcb_group_id])
      ) {
        ownedPcbGroupIds[rec.pcb_group_id] = true
        groupChanged = true
      }
    }
  }

  const ownedPcbComponentIds: Record<string, boolean> = Object.create(null)
  const foreignPcbComponentIds: Record<string, boolean> = Object.create(null)
  const ownedPcbTraceIds: Record<string, boolean> = Object.create(null)
  const foreignPcbTraceIds: Record<string, boolean> = Object.create(null)

  for (const element of circuitJson) {
    if (element.type === "pcb_component") {
      const rec = element as {
        pcb_component_id: string
        pcb_board_id?: string
        pcb_group_id?: string
        source_component_id?: string
        subcircuit_id?: string
      }
      if (rec.pcb_board_id) {
        if (rec.pcb_board_id === pcbBoardId) {
          ownedPcbComponentIds[rec.pcb_component_id] = true
        } else {
          foreignPcbComponentIds[rec.pcb_component_id] = true
        }
      } else if (
        (rec.pcb_group_id && foreignPcbGroupIds[rec.pcb_group_id]) ||
        (rec.source_component_id &&
          foreignSourceComponentIds[rec.source_component_id]) ||
        (rec.subcircuit_id && foreignSubcircuitIds[rec.subcircuit_id])
      ) {
        foreignPcbComponentIds[rec.pcb_component_id] = true
      } else if (
        (rec.pcb_group_id && ownedPcbGroupIds[rec.pcb_group_id]) ||
        (rec.source_component_id &&
          ownedSourceComponentIds[rec.source_component_id]) ||
        (rec.subcircuit_id && ownedSubcircuitIds[rec.subcircuit_id])
      ) {
        ownedPcbComponentIds[rec.pcb_component_id] = true
      }
    } else if (element.type === "pcb_trace") {
      const rec = element as {
        pcb_trace_id: string
        pcb_board_id?: string
        pcb_group_id?: string
        subcircuit_id?: string
      }
      if (rec.pcb_board_id) {
        if (rec.pcb_board_id === pcbBoardId) {
          ownedPcbTraceIds[rec.pcb_trace_id] = true
        } else {
          foreignPcbTraceIds[rec.pcb_trace_id] = true
        }
      } else if (
        (rec.pcb_group_id && foreignPcbGroupIds[rec.pcb_group_id]) ||
        (rec.subcircuit_id && foreignSubcircuitIds[rec.subcircuit_id])
      ) {
        foreignPcbTraceIds[rec.pcb_trace_id] = true
      } else if (
        (rec.pcb_group_id && ownedPcbGroupIds[rec.pcb_group_id]) ||
        (rec.subcircuit_id && ownedSubcircuitIds[rec.subcircuit_id])
      ) {
        ownedPcbTraceIds[rec.pcb_trace_id] = true
      }
    }
  }

  const selected: CircuitJson = []
  for (const element of circuitJson) {
    if (!element.type.startsWith("pcb_") || element.type === "pcb_panel") {
      continue
    }
    const rec = element as {
      pcb_board_id?: string
      pcb_component_id?: string
      pcb_group_id?: string
      pcb_trace_id?: string
      subcircuit_id?: string
      source_group_id?: string
    }
    if (rec.pcb_board_id) {
      if (rec.pcb_board_id === pcbBoardId) selected.push(element)
      continue
    }
    if (rec.pcb_component_id) {
      if (ownedPcbComponentIds[rec.pcb_component_id]) {
        selected.push(element)
        continue
      }
      if (foreignPcbComponentIds[rec.pcb_component_id]) continue
    }
    if (rec.pcb_group_id) {
      if (ownedPcbGroupIds[rec.pcb_group_id]) {
        selected.push(element)
        continue
      }
      if (foreignPcbGroupIds[rec.pcb_group_id]) continue
    }
    if (rec.pcb_trace_id) {
      if (ownedPcbTraceIds[rec.pcb_trace_id]) {
        selected.push(element)
        continue
      }
      if (foreignPcbTraceIds[rec.pcb_trace_id]) continue
    }
    if (rec.subcircuit_id) {
      if (ownedSubcircuitIds[rec.subcircuit_id]) {
        selected.push(element)
        continue
      }
      if (foreignSubcircuitIds[rec.subcircuit_id]) continue
    }
    if (rec.source_group_id) {
      if (ownedGroupIds[rec.source_group_id]) {
        selected.push(element)
        continue
      }
      if (foreignGroupIds[rec.source_group_id]) continue
    }
    if (boardCount === 1) {
      selected.push(element)
    }
  }
  return selected
}
