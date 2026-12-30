// Saving and loading the player
// Depends on: window.Player
//
//   Save.write(player)         // -> { ok, error }   (browser storage)
//   Save.read()                // -> { player, warnings, error }   (player null if none)
//   Save.toFile(player)        // -> JSON text for a backup file
//   Save.fromFile(text)        // -> { player, warnings } or throws
//
// Saves live in this browser's localStorage, which a private window or
// clearing site data wipes, so the game also offers a save file to download.

(function () {
  "use strict";

  const KEY = "pokemon-game-save";

  function storage() {
    try { return window.localStorage || null; } catch (e) { return null; }
  }

  function write(player, rescueSave, expected) {
    const store = storage();
    if (!store) return { ok: false, error: "This browser isn't letting the game save." };
    try {
      const savedAt = Date.now();
      const snapshot = { ...player, savedAt };
      if (rescueSave) snapshot.rescueSave = rescueSave;
      else delete snapshot.rescueSave;
      const text = window.Player.serialize(snapshot);
      // Replace a suspend in one atomic write. A stale title menu must never
      // consume a newer save or allow the same adventure to resume twice.
      if (expected !== undefined && store.getItem(KEY) !== expected)
        return { ok:false, error:"The saved adventure changed. Please select Continue again." };
      store.setItem(KEY, text);
      player.savedAt = savedAt;
      return { ok: true };
    } catch (e) {
      return { ok: false, error: "Saving failed: " + e.message };
    }
  }

  function read() {
    const store = storage();
    let text = null;
    try { text = store && store.getItem(KEY); } catch (e) { text = null; }
    if (!text) return { player: null, warnings: [] };
    try {
      const raw = JSON.parse(text);
      const saved = Object.assign({ error: null }, window.Player.load(raw));
      if (raw.rescueSave) saved.rescue = { ...raw.rescueSave, text };
      return saved;
    } catch (e) {
      return { player: null, warnings: [], error: "Your save couldn't be loaded: " + e.message };
    }
  }

  // The title preview is read-only. Only Continue can spend a quicksave.
  // Keep the live team on its floor while replacing the durable copy with
  // the outcome of switching off without another quicksave.
  function continueRescue(saved) {
    const { player, rescue } = saved;
    if (!rescue) return { ok:true };
    const { kind, zone, text } = rescue;
    const team = player.realms.rescue;
    // Replace only Rescue state and location in the original save. Title
    // preview normalization of other realms is not part of this transaction.
    const fallback = JSON.parse(text);
    if (kind === "interrupted" && !team.run) {
      const result = write(fallback, null, text);
      if (result.ok) player.savedAt = fallback.savedAt;
      return result;
    }
    const quick = kind === "quick";
    if (quick ? player.location.map !== Rescue.woods || team.run?.zone !== zone
              : kind !== "departure" || team.run || !Rescue.rules(zone)?.saveRequired)
      return { ok:false, error:"This dungeon save is incomplete." };
    const copy = structuredClone(team);
    // Departure is saved before the first floor is built. Only the party
    // that actually entered can lose equipment.
    if (!quick) copy.run = { zone, partyLimit:Rescue.rules(zone).party };
    Rescue.fail(copy);
    const location = zone >= 75 ? {map:Rescue.dojo,x:17,y:15,facing:"up"} : Rescue.home(copy);
    fallback.location = location;
    fallback.realms.rescue = copy;
    const result = write(fallback, quick ? {kind:"interrupted",zone} : null, text);
    if (result.ok) {
      player.savedAt = fallback.savedAt;
      if (!quick) {
        player.location = location;
        player.realms.rescue = copy;
      }
    }
    return result;
  }

  function clear() {
    try { const store = storage(); if (store) store.removeItem(KEY); } catch (e) { /* nothing to clear */ }
  }

  function toFile(player) {
    return JSON.stringify(player, null, 1);
  }

  function fromFile(text) {
    let data;
    try { data = JSON.parse(text); } catch (e) { throw new Error("That file isn't a save file."); }
    return window.Player.load(data);
  }

  window.Save = { KEY, write, read, continueRescue, clear, toFile, fromFile };
})();
