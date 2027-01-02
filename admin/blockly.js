// GENERATED FILE - do not edit.
// Source: src-blockly/blockly.ts - rebuild with `npm run build:blockly`.
"use strict";
(() => {
  // src-blockly/helpers.ts
  var Blockly = window.Blockly;
  function instanceOptions() {
    const options = [[Blockly.Translate("pushover_anyInstance"), ""]];
    const instances = window.main?.instances;
    if (instances) {
      for (let i = 0; i < instances.length; i++) {
        const m = instances[i].match(/^system\.adapter\.pushover\.(\d+)$/);
        if (m) {
          const n = parseInt(m[1], 10);
          options.push([`pushover.${n}`, `.${n}`]);
        }
      }
    }
    if (options.length === 1) {
      for (let n = 0; n <= 4; n++) {
        options.push([`pushover.${n}`, `.${n}`]);
      }
    }
    return options;
  }
  function logLevelOptions() {
    return [
      [Blockly.Translate("pushover_log_none"), ""],
      [Blockly.Translate("pushover_log_info"), "log"],
      [Blockly.Translate("pushover_log_debug"), "debug"],
      [Blockly.Translate("pushover_log_warn"), "warn"],
      [Blockly.Translate("pushover_log_error"), "error"]
    ];
  }
  function logLine(logLevel, prefix, message) {
    if (!logLevel) {
      return "";
    }
    return `console.${logLevel}('${prefix}: '${message ? ` + ${message}` : ""});
`;
  }
  function makeOptional(input) {
    if (input.connection) {
      input.connection._optional = true;
    }
  }
  function registerGenerator(type, generator) {
    if (Blockly.JavaScript.forBlock) {
      Blockly.JavaScript.forBlock[type] = generator;
    } else {
      Blockly.JavaScript[type] = generator;
    }
  }

  // src-blockly/blocks/glances.ts
  var Blockly2 = window.Blockly;
  function installGlances() {
    Blockly2.Sendto.blocks.glances = `<block type="glances">
  <field name="INSTANCE"></field>
  <field name="LOG"></field>
  <value name="MESSAGE">
    <shadow type="text">
      <field name="TEXT">text</field>
    </shadow>
  </value>
</block>`;
    Blockly2.Blocks.glances = {
      init: function() {
        this.appendDummyInput("INSTANCE").appendField(Blockly2.Translate("glances")).appendField(new Blockly2.FieldDropdown(instanceOptions()), "INSTANCE");
        this.appendValueInput("MESSAGE").appendField(Blockly2.Translate("pushover_message"));
        for (const [name, word, check] of [
          ["TITLE", "pushover_title", "String"],
          ["SUBTEXT", "glances_subtext", "String"],
          ["COUNT", "glances_count", "Number"],
          // the original had 'number' here, which matches no output type at all - a number
          // block could not be plugged into this input
          ["PERCENT", "glances_percent", "Number"],
          ["DEVICE", "pushover_device", "String"]
        ]) {
          makeOptional(this.appendValueInput(name).setCheck(check).appendField(Blockly2.Translate(word)));
        }
        this.appendDummyInput("LOG").appendField(Blockly2.Translate("pushover_log")).appendField(new Blockly2.FieldDropdown(logLevelOptions()), "LOG");
        this.setInputsInline(false);
        this.setPreviousStatement(true, null);
        this.setNextStatement(true, null);
        this.setColour(Blockly2.Sendto.HUE);
        this.setTooltip(Blockly2.Translate("pushover_tooltip"));
        this.setHelpUrl(Blockly2.Translate("pushover_help"));
      }
    };
    registerGenerator("glances", (block) => {
      const instance = block.getFieldValue("INSTANCE");
      const logLevel = block.getFieldValue("LOG");
      const message = Blockly2.JavaScript.valueToCode(block, "MESSAGE", Blockly2.JavaScript.ORDER_ATOMIC);
      const lines = ["{\n"];
      if (message) {
        lines.push(`  message: ${message},
`);
      }
      for (const [input, key] of [
        ["COUNT", "count"],
        ["PERCENT", "percent"]
      ]) {
        const value = Blockly2.JavaScript.valueToCode(block, input, Blockly2.JavaScript.ORDER_ATOMIC);
        if (value) {
          lines.push(`  ${key}: parseInt(${value}, 10),
`);
        }
      }
      for (const [input, key] of [
        ["SUBTEXT", "subtext"],
        ["TITLE", "title"],
        ["DEVICE", "device"]
      ]) {
        const value = Blockly2.JavaScript.valueToCode(block, input, Blockly2.JavaScript.ORDER_ATOMIC);
        if (value) {
          lines.push(`  ${key}: ${value},
`);
        }
      }
      lines.push("}");
      return `sendTo('pushover${instance}', 'glances', ${lines.join("")});
${logLine(logLevel, `pushover${instance} (glances)`, message)}`;
    });
  }

  // src-blockly/sounds.ts
  var SOUND_IDS = [
    "",
    "pushover",
    "bike",
    "bugle",
    "cashregister",
    "classical",
    "cosmic",
    "falling",
    "gamelan",
    "incoming",
    "intermission",
    "magic",
    "mechanical",
    "pianobar",
    "siren",
    "spacealarm",
    "tugboat",
    "alien",
    "climb",
    "persistent",
    "echo",
    "updown",
    "none"
  ];
  function soundOptions() {
    return SOUND_IDS.map((id) => [window.Blockly.Translate(`pushover_sound_${id || "default"}`), id]);
  }

  // src-blockly/blocks/pushover.ts
  var Blockly3 = window.Blockly;
  function installPushover() {
    Blockly3.Sendto.blocks.pushover = `<block type="pushover">
  <field name="INSTANCE"></field>
  <field name="SOUND"></field>
  <field name="PRIORITY">0</field>
  <field name="LOG"></field>
  <value name="MESSAGE">
    <shadow type="text">
      <field name="TEXT">text</field>
    </shadow>
  </value>
  <value name="SOUND_CUSTOM">
    <shadow type="text">
      <field name="TEXT"></field>
    </shadow>
  </value>
</block>`;
    Blockly3.Blocks.pushover = {
      init: function() {
        this.appendDummyInput("INSTANCE").appendField(Blockly3.Translate("pushover")).appendField(new Blockly3.FieldDropdown(instanceOptions()), "INSTANCE");
        this.appendValueInput("MESSAGE").appendField(Blockly3.Translate("pushover_message"));
        this.appendDummyInput("SOUND").appendField(Blockly3.Translate("pushover_sound")).appendField(new Blockly3.FieldDropdown(soundOptions()), "SOUND");
        this.appendValueInput("SOUND_CUSTOM").setCheck(null).appendField(Blockly3.Translate("pushover_custom_sound"));
        this.appendDummyInput("PRIORITY").appendField(Blockly3.Translate("pushover_priority")).appendField(
          new Blockly3.FieldDropdown([
            [Blockly3.Translate("pushover_normal"), "0"],
            [Blockly3.Translate("pushover_high"), "1"],
            [Blockly3.Translate("pushover_quiet"), "-1"],
            [Blockly3.Translate("pushover_lowest"), "-2"],
            [Blockly3.Translate("pushover_confirmation"), "2"]
          ]),
          "PRIORITY"
        );
        for (const [name, word, check] of [
          ["TITLE", "pushover_title", "String"],
          ["URL", "pushover_url", "String"],
          ["URL_TITLE", "pushover_url_title", "String"],
          ["ATTACHMENT", "pushover_attachment", "String"],
          ["DEVICE", "pushover_device", "String"],
          ["TAGS", "pushover_tags", "String"],
          ["TIMESTAMP", "pushover_timestamp", "Date"]
        ]) {
          makeOptional(this.appendValueInput(name).setCheck(check).appendField(Blockly3.Translate(word)));
        }
        this.appendDummyInput("LOG").appendField(Blockly3.Translate("pushover_log")).appendField(new Blockly3.FieldDropdown(logLevelOptions()), "LOG");
        makeOptional(
          this.appendValueInput("TTL").setCheck("Number").appendField(Blockly3.Translate("pushover_ttl"))
        );
        this.appendDummyInput("FORMAT").appendField(Blockly3.Translate("pushover_format")).appendField(
          new Blockly3.FieldDropdown([
            [Blockly3.Translate("pushover_format_none"), "none"],
            [Blockly3.Translate("pushover_format_html"), "html"],
            [Blockly3.Translate("pushover_format_mono"), "monospace"]
          ]),
          "FORMAT"
        );
        this.setInputsInline(false);
        this.setPreviousStatement(true, null);
        this.setNextStatement(true, null);
        this.setColour(Blockly3.Sendto.HUE);
        this.setTooltip(Blockly3.Translate("pushover_tooltip"));
        this.setHelpUrl(Blockly3.Translate("pushover_help"));
      }
    };
    registerGenerator("pushover", (block) => {
      const instance = block.getFieldValue("INSTANCE");
      const logLevel = block.getFieldValue("LOG");
      const message = Blockly3.JavaScript.valueToCode(block, "MESSAGE", Blockly3.JavaScript.ORDER_ATOMIC);
      const customSound = Blockly3.JavaScript.valueToCode(block, "SOUND_CUSTOM", Blockly3.JavaScript.ORDER_ATOMIC);
      const lines = ["{\n"];
      if (message) {
        lines.push(`  message: ${message},
`);
      }
      if (customSound && customSound !== "''") {
        lines.push(`  sound: ${customSound},
`);
      } else {
        lines.push(`  sound: '${block.getFieldValue("SOUND")}',
`);
      }
      const priority = parseInt(block.getFieldValue("PRIORITY"), 10);
      if (priority) {
        lines.push(`  priority: ${priority},
`);
        if (priority === 2) {
          lines.push("  retry: 60,\n");
          lines.push("  expire: 3600,\n");
        }
      }
      for (const [input, key] of [
        ["URL", "url"],
        ["URL_TITLE", "url_title"],
        ["ATTACHMENT", "file"],
        ["TITLE", "title"],
        ["DEVICE", "device"],
        ["TAGS", "tags"],
        ["TIMESTAMP", "timestamp"],
        ["TTL", "ttl"]
      ]) {
        const value = Blockly3.JavaScript.valueToCode(block, input, Blockly3.JavaScript.ORDER_ATOMIC);
        if (value) {
          lines.push(`  ${key}: ${value},
`);
        }
      }
      switch (block.getFieldValue("FORMAT")) {
        case "html":
          lines.push("  html: 1,\n");
          break;
        case "monospace":
          lines.push("  monospace: 1,\n");
          break;
        default:
          break;
      }
      lines.push("}");
      return `sendTo('pushover${instance}', 'send', ${lines.join("")});
${logLine(logLevel, `pushover${instance}`, message)}`;
    });
  }

  // src-blockly/i18n/de.json
  var de_default = {
    glances: "Pushover Glances",
    glances_count: "Anzahl",
    glances_percent: "Prozent",
    glances_subtext: "Zweite Zeile",
    glances_tooltip: "Pushover-Glances-Widget aktualisieren",
    pushover: "Pushover",
    pushover_anyInstance: "Alle Instanzen",
    pushover_attachment: "Anhang (optional)",
    pushover_confirmation: "mit Bestätigung",
    pushover_custom_sound: "eigener Ton",
    pushover_device: "Gerätename (optional)",
    pushover_format: "Formatierung (optional)",
    pushover_format_html: "HTML",
    pushover_format_mono: "Monospace",
    pushover_format_none: "keins",
    pushover_high: "hohe Priorität",
    pushover_log: "Log-Stufe",
    pushover_log_debug: "Debug",
    pushover_log_error: "Fehler",
    pushover_log_info: "Info",
    pushover_log_none: "keins",
    pushover_log_warn: "Warnung",
    pushover_lowest: "niedrigste",
    pushover_message: "Nachricht",
    pushover_normal: "Standard",
    pushover_priority: "Priorität",
    pushover_quiet: "leise",
    pushover_sound: "Ton",
    pushover_sound_alien: "alien",
    pushover_sound_bike: "bike",
    pushover_sound_bugle: "bugle",
    pushover_sound_cashregister: "cashregister",
    pushover_sound_classical: "classical",
    pushover_sound_climb: "climb",
    pushover_sound_cosmic: "cosmic",
    pushover_sound_default: "Standard",
    pushover_sound_echo: "echo",
    pushover_sound_falling: "falling",
    pushover_sound_gamelan: "gamelan",
    pushover_sound_incoming: "incoming",
    pushover_sound_intermission: "intermission",
    pushover_sound_magic: "magic",
    pushover_sound_mechanical: "mechanical",
    pushover_sound_none: "keins",
    pushover_sound_persistent: "persistent",
    pushover_sound_pianobar: "pianobar",
    pushover_sound_pushover: "pushover",
    pushover_sound_siren: "siren",
    pushover_sound_spacealarm: "spacealarm",
    pushover_sound_tugboat: "tugboat",
    pushover_sound_updown: "updown",
    pushover_tags: "Tags (optional)",
    pushover_timestamp: "Zeit in ms (optional)",
    pushover_title: "Titel (optional)",
    pushover_tooltip: "Nachricht per Pushover senden",
    pushover_ttl: "TTL in Sekunden (optional)",
    pushover_url: "URL (optional)",
    pushover_url_title: "URL-Titel (optional)"
  };

  // src-blockly/i18n/en.json
  var en_default = {
    glances: "Pushover Glances",
    glances_count: "Count",
    glances_percent: "Percent",
    glances_subtext: "Second line",
    glances_tooltip: "Update the Pushover Glances widget",
    pushover: "Pushover",
    pushover_anyInstance: "All instances",
    pushover_attachment: "attachment (optional)",
    pushover_confirmation: "with confirmation",
    pushover_custom_sound: "custom sound",
    pushover_device: "device name (optional)",
    pushover_format: "formatting (optional)",
    pushover_format_html: "HTML",
    pushover_format_mono: "monospace",
    pushover_format_none: "none",
    pushover_high: "high priority",
    pushover_log: "log level",
    pushover_log_debug: "debug",
    pushover_log_error: "error",
    pushover_log_info: "info",
    pushover_log_none: "none",
    pushover_log_warn: "warning",
    pushover_lowest: "lowest",
    pushover_message: "message",
    pushover_normal: "default",
    pushover_priority: "priority",
    pushover_quiet: "quiet",
    pushover_sound: "sound",
    pushover_sound_alien: "alien",
    pushover_sound_bike: "bike",
    pushover_sound_bugle: "bugle",
    pushover_sound_cashregister: "cashregister",
    pushover_sound_classical: "classical",
    pushover_sound_climb: "climb",
    pushover_sound_cosmic: "cosmic",
    pushover_sound_default: "default",
    pushover_sound_echo: "echo",
    pushover_sound_falling: "falling",
    pushover_sound_gamelan: "gamelan",
    pushover_sound_incoming: "incoming",
    pushover_sound_intermission: "intermission",
    pushover_sound_magic: "magic",
    pushover_sound_mechanical: "mechanical",
    pushover_sound_none: "none",
    pushover_sound_persistent: "persistent",
    pushover_sound_pianobar: "pianobar",
    pushover_sound_pushover: "pushover",
    pushover_sound_siren: "siren",
    pushover_sound_spacealarm: "spacealarm",
    pushover_sound_tugboat: "tugboat",
    pushover_sound_updown: "updown",
    pushover_tags: "tags (optional)",
    pushover_timestamp: "time in ms (optional)",
    pushover_title: "title (optional)",
    pushover_tooltip: "Send a message via Pushover",
    pushover_ttl: "TTL in seconds (optional)",
    pushover_url: "URL (optional)",
    pushover_url_title: "URL title (optional)"
  };

  // src-blockly/i18n/es.json
  var es_default = {
    glances: "Pushover Glances",
    glances_count: "Cantidad",
    glances_percent: "Porcentaje",
    glances_subtext: "Segunda línea",
    glances_tooltip: "Actualizar el widget Glances de Pushover",
    pushover: "Pushover",
    pushover_anyInstance: "Todas las instancias",
    pushover_attachment: "adjunto (opcional)",
    pushover_confirmation: "con confirmación",
    pushover_custom_sound: "sonido personalizado",
    pushover_device: "nombre del dispositivo (opcional)",
    pushover_format: "formato (opcional)",
    pushover_format_html: "HTML",
    pushover_format_mono: "monoespaciado",
    pushover_format_none: "ninguno",
    pushover_high: "prioridad alta",
    pushover_log: "nivel de registro",
    pushover_log_debug: "debug",
    pushover_log_error: "error",
    pushover_log_info: "info",
    pushover_log_none: "ninguno",
    pushover_log_warn: "advertencia",
    pushover_lowest: "mínima",
    pushover_message: "mensaje",
    pushover_normal: "predeterminado",
    pushover_priority: "prioridad",
    pushover_quiet: "silencioso",
    pushover_sound: "sonido",
    pushover_sound_alien: "alien",
    pushover_sound_bike: "bike",
    pushover_sound_bugle: "bugle",
    pushover_sound_cashregister: "cashregister",
    pushover_sound_classical: "classical",
    pushover_sound_climb: "climb",
    pushover_sound_cosmic: "cosmic",
    pushover_sound_default: "predeterminado",
    pushover_sound_echo: "echo",
    pushover_sound_falling: "falling",
    pushover_sound_gamelan: "gamelan",
    pushover_sound_incoming: "incoming",
    pushover_sound_intermission: "intermission",
    pushover_sound_magic: "magic",
    pushover_sound_mechanical: "mechanical",
    pushover_sound_none: "ninguno",
    pushover_sound_persistent: "persistent",
    pushover_sound_pianobar: "pianobar",
    pushover_sound_pushover: "pushover",
    pushover_sound_siren: "siren",
    pushover_sound_spacealarm: "spacealarm",
    pushover_sound_tugboat: "tugboat",
    pushover_sound_updown: "updown",
    pushover_tags: "etiquetas (opcional)",
    pushover_timestamp: "hora en ms (opcional)",
    pushover_title: "título (opcional)",
    pushover_tooltip: "Enviar un mensaje por Pushover",
    pushover_ttl: "TTL en segundos (opcional)",
    pushover_url: "URL (opcional)",
    pushover_url_title: "título de la URL (opcional)"
  };

  // src-blockly/i18n/fr.json
  var fr_default = {
    glances: "Pushover Glances",
    glances_count: "Nombre",
    glances_percent: "Pourcentage",
    glances_subtext: "Deuxième ligne",
    glances_tooltip: "Mettre à jour le widget Glances de Pushover",
    pushover: "Pushover",
    pushover_anyInstance: "Toutes les instances",
    pushover_attachment: "pièce jointe (facultatif)",
    pushover_confirmation: "avec confirmation",
    pushover_custom_sound: "son personnalisé",
    pushover_device: "nom de l'appareil (facultatif)",
    pushover_format: "mise en forme (facultatif)",
    pushover_format_html: "HTML",
    pushover_format_mono: "chasse fixe",
    pushover_format_none: "aucun",
    pushover_high: "priorité haute",
    pushover_log: "niveau de journalisation",
    pushover_log_debug: "debug",
    pushover_log_error: "error",
    pushover_log_info: "info",
    pushover_log_none: "aucun",
    pushover_log_warn: "avertissement",
    pushover_lowest: "la plus basse",
    pushover_message: "message",
    pushover_normal: "par défaut",
    pushover_priority: "priorité",
    pushover_quiet: "silencieux",
    pushover_sound: "son",
    pushover_sound_alien: "alien",
    pushover_sound_bike: "bike",
    pushover_sound_bugle: "bugle",
    pushover_sound_cashregister: "cashregister",
    pushover_sound_classical: "classical",
    pushover_sound_climb: "climb",
    pushover_sound_cosmic: "cosmic",
    pushover_sound_default: "par défaut",
    pushover_sound_echo: "echo",
    pushover_sound_falling: "falling",
    pushover_sound_gamelan: "gamelan",
    pushover_sound_incoming: "incoming",
    pushover_sound_intermission: "intermission",
    pushover_sound_magic: "magic",
    pushover_sound_mechanical: "mechanical",
    pushover_sound_none: "aucun",
    pushover_sound_persistent: "persistent",
    pushover_sound_pianobar: "pianobar",
    pushover_sound_pushover: "pushover",
    pushover_sound_siren: "siren",
    pushover_sound_spacealarm: "spacealarm",
    pushover_sound_tugboat: "tugboat",
    pushover_sound_updown: "updown",
    pushover_tags: "tags (facultatif)",
    pushover_timestamp: "heure en ms (facultatif)",
    pushover_title: "titre (facultatif)",
    pushover_tooltip: "Envoyer un message via Pushover",
    pushover_ttl: "TTL en secondes (facultatif)",
    pushover_url: "URL (facultatif)",
    pushover_url_title: "titre de l'URL (facultatif)"
  };

  // src-blockly/i18n/it.json
  var it_default = {
    glances: "Pushover Glances",
    glances_count: "Conteggio",
    glances_percent: "Percentuale",
    glances_subtext: "Seconda riga",
    glances_tooltip: "Aggiorna il widget Glances di Pushover",
    pushover: "Pushover",
    pushover_anyInstance: "Tutte le istanze",
    pushover_attachment: "allegato (opzionale)",
    pushover_confirmation: "con conferma",
    pushover_custom_sound: "suono personalizzato",
    pushover_device: "nome del dispositivo (opzionale)",
    pushover_format: "formattazione (opzionale)",
    pushover_format_html: "HTML",
    pushover_format_mono: "monospazio",
    pushover_format_none: "nessuno",
    pushover_high: "priorità alta",
    pushover_log: "livello di log",
    pushover_log_debug: "debug",
    pushover_log_error: "error",
    pushover_log_info: "info",
    pushover_log_none: "nessuno",
    pushover_log_warn: "avviso",
    pushover_lowest: "minima",
    pushover_message: "messaggio",
    pushover_normal: "predefinito",
    pushover_priority: "priorità",
    pushover_quiet: "silenzioso",
    pushover_sound: "suono",
    pushover_sound_alien: "alien",
    pushover_sound_bike: "bike",
    pushover_sound_bugle: "bugle",
    pushover_sound_cashregister: "cashregister",
    pushover_sound_classical: "classical",
    pushover_sound_climb: "climb",
    pushover_sound_cosmic: "cosmic",
    pushover_sound_default: "predefinito",
    pushover_sound_echo: "echo",
    pushover_sound_falling: "falling",
    pushover_sound_gamelan: "gamelan",
    pushover_sound_incoming: "incoming",
    pushover_sound_intermission: "intermission",
    pushover_sound_magic: "magic",
    pushover_sound_mechanical: "mechanical",
    pushover_sound_none: "nessuno",
    pushover_sound_persistent: "persistent",
    pushover_sound_pianobar: "pianobar",
    pushover_sound_pushover: "pushover",
    pushover_sound_siren: "siren",
    pushover_sound_spacealarm: "spacealarm",
    pushover_sound_tugboat: "tugboat",
    pushover_sound_updown: "updown",
    pushover_tags: "tag (opzionale)",
    pushover_timestamp: "ora in ms (opzionale)",
    pushover_title: "titolo (opzionale)",
    pushover_tooltip: "Invia un messaggio tramite Pushover",
    pushover_ttl: "TTL in secondi (opzionale)",
    pushover_url: "URL (opzionale)",
    pushover_url_title: "titolo dell'URL (opzionale)"
  };

  // src-blockly/i18n/nl.json
  var nl_default = {
    glances: "Pushover Glances",
    glances_count: "Aantal",
    glances_percent: "Percentage",
    glances_subtext: "Tweede regel",
    glances_tooltip: "Pushover Glances-widget bijwerken",
    pushover: "Pushover",
    pushover_anyInstance: "Alle instanties",
    pushover_attachment: "bijlage (optioneel)",
    pushover_confirmation: "met bevestiging",
    pushover_custom_sound: "eigen geluid",
    pushover_device: "apparaatnaam (optioneel)",
    pushover_format: "opmaak (optioneel)",
    pushover_format_html: "HTML",
    pushover_format_mono: "monospace",
    pushover_format_none: "geen",
    pushover_high: "hoge prioriteit",
    pushover_log: "logniveau",
    pushover_log_debug: "debug",
    pushover_log_error: "error",
    pushover_log_info: "info",
    pushover_log_none: "geen",
    pushover_log_warn: "waarschuwing",
    pushover_lowest: "laagste",
    pushover_message: "bericht",
    pushover_normal: "standaard",
    pushover_priority: "prioriteit",
    pushover_quiet: "stil",
    pushover_sound: "geluid",
    pushover_sound_alien: "alien",
    pushover_sound_bike: "bike",
    pushover_sound_bugle: "bugle",
    pushover_sound_cashregister: "cashregister",
    pushover_sound_classical: "classical",
    pushover_sound_climb: "climb",
    pushover_sound_cosmic: "cosmic",
    pushover_sound_default: "standaard",
    pushover_sound_echo: "echo",
    pushover_sound_falling: "falling",
    pushover_sound_gamelan: "gamelan",
    pushover_sound_incoming: "incoming",
    pushover_sound_intermission: "intermission",
    pushover_sound_magic: "magic",
    pushover_sound_mechanical: "mechanical",
    pushover_sound_none: "geen",
    pushover_sound_persistent: "persistent",
    pushover_sound_pianobar: "pianobar",
    pushover_sound_pushover: "pushover",
    pushover_sound_siren: "siren",
    pushover_sound_spacealarm: "spacealarm",
    pushover_sound_tugboat: "tugboat",
    pushover_sound_updown: "updown",
    pushover_tags: "tags (optioneel)",
    pushover_timestamp: "tijd in ms (optioneel)",
    pushover_title: "titel (optioneel)",
    pushover_tooltip: "Bericht via Pushover verzenden",
    pushover_ttl: "TTL in seconden (optioneel)",
    pushover_url: "URL (optioneel)",
    pushover_url_title: "URL-titel (optioneel)"
  };

  // src-blockly/i18n/pl.json
  var pl_default = {
    glances: "Pushover Glances",
    glances_count: "Liczba",
    glances_percent: "Procent",
    glances_subtext: "Druga linia",
    glances_tooltip: "Aktualizuje widżet Glances Pushover",
    pushover: "Pushover",
    pushover_anyInstance: "Wszystkie instancje",
    pushover_attachment: "załącznik (opcjonalnie)",
    pushover_confirmation: "z potwierdzeniem",
    pushover_custom_sound: "własny dźwięk",
    pushover_device: "nazwa urządzenia (opcjonalnie)",
    pushover_format: "formatowanie (opcjonalnie)",
    pushover_format_html: "HTML",
    pushover_format_mono: "stała szerokość",
    pushover_format_none: "brak",
    pushover_high: "wysoki priorytet",
    pushover_log: "poziom logowania",
    pushover_log_debug: "debug",
    pushover_log_error: "error",
    pushover_log_info: "info",
    pushover_log_none: "brak",
    pushover_log_warn: "ostrzeżenie",
    pushover_lowest: "najniższy",
    pushover_message: "wiadomość",
    pushover_normal: "domyślnie",
    pushover_priority: "priorytet",
    pushover_quiet: "cichy",
    pushover_sound: "dźwięk",
    pushover_sound_alien: "alien",
    pushover_sound_bike: "bike",
    pushover_sound_bugle: "bugle",
    pushover_sound_cashregister: "cashregister",
    pushover_sound_classical: "classical",
    pushover_sound_climb: "climb",
    pushover_sound_cosmic: "cosmic",
    pushover_sound_default: "domyślnie",
    pushover_sound_echo: "echo",
    pushover_sound_falling: "falling",
    pushover_sound_gamelan: "gamelan",
    pushover_sound_incoming: "incoming",
    pushover_sound_intermission: "intermission",
    pushover_sound_magic: "magic",
    pushover_sound_mechanical: "mechanical",
    pushover_sound_none: "brak",
    pushover_sound_persistent: "persistent",
    pushover_sound_pianobar: "pianobar",
    pushover_sound_pushover: "pushover",
    pushover_sound_siren: "siren",
    pushover_sound_spacealarm: "spacealarm",
    pushover_sound_tugboat: "tugboat",
    pushover_sound_updown: "updown",
    pushover_tags: "tagi (opcjonalnie)",
    pushover_timestamp: "czas w ms (opcjonalnie)",
    pushover_title: "tytuł (opcjonalnie)",
    pushover_tooltip: "Wysyła wiadomość przez Pushover",
    pushover_ttl: "TTL w sekundach (opcjonalnie)",
    pushover_url: "URL (opcjonalnie)",
    pushover_url_title: "tytuł URL (opcjonalnie)"
  };

  // src-blockly/i18n/pt.json
  var pt_default = {
    glances: "Pushover Glances",
    glances_count: "Contagem",
    glances_percent: "Porcentagem",
    glances_subtext: "Segunda linha",
    glances_tooltip: "Atualizar o widget Glances do Pushover",
    pushover: "Pushover",
    pushover_anyInstance: "Todas as instâncias",
    pushover_attachment: "anexo (opcional)",
    pushover_confirmation: "com confirmação",
    pushover_custom_sound: "som personalizado",
    pushover_device: "nome do dispositivo (opcional)",
    pushover_format: "formatação (opcional)",
    pushover_format_html: "HTML",
    pushover_format_mono: "monoespaçado",
    pushover_format_none: "nenhum",
    pushover_high: "prioridade alta",
    pushover_log: "nível de log",
    pushover_log_debug: "debug",
    pushover_log_error: "error",
    pushover_log_info: "info",
    pushover_log_none: "nenhum",
    pushover_log_warn: "aviso",
    pushover_lowest: "mínima",
    pushover_message: "mensagem",
    pushover_normal: "padrão",
    pushover_priority: "prioridade",
    pushover_quiet: "silencioso",
    pushover_sound: "som",
    pushover_sound_alien: "alien",
    pushover_sound_bike: "bike",
    pushover_sound_bugle: "bugle",
    pushover_sound_cashregister: "cashregister",
    pushover_sound_classical: "classical",
    pushover_sound_climb: "climb",
    pushover_sound_cosmic: "cosmic",
    pushover_sound_default: "padrão",
    pushover_sound_echo: "echo",
    pushover_sound_falling: "falling",
    pushover_sound_gamelan: "gamelan",
    pushover_sound_incoming: "incoming",
    pushover_sound_intermission: "intermission",
    pushover_sound_magic: "magic",
    pushover_sound_mechanical: "mechanical",
    pushover_sound_none: "nenhum",
    pushover_sound_persistent: "persistent",
    pushover_sound_pianobar: "pianobar",
    pushover_sound_pushover: "pushover",
    pushover_sound_siren: "siren",
    pushover_sound_spacealarm: "spacealarm",
    pushover_sound_tugboat: "tugboat",
    pushover_sound_updown: "updown",
    pushover_tags: "tags (opcional)",
    pushover_timestamp: "hora em ms (opcional)",
    pushover_title: "título (opcional)",
    pushover_tooltip: "Enviar uma mensagem pelo Pushover",
    pushover_ttl: "TTL em segundos (opcional)",
    pushover_url: "URL (opcional)",
    pushover_url_title: "título da URL (opcional)"
  };

  // src-blockly/i18n/ru.json
  var ru_default = {
    glances: "Pushover Glances",
    glances_count: "Количество",
    glances_percent: "Процент",
    glances_subtext: "Вторая строка",
    glances_tooltip: "Обновляет виджет Pushover Glances",
    pushover: "Pushover",
    pushover_anyInstance: "Все экземпляры",
    pushover_attachment: "вложение (необязательно)",
    pushover_confirmation: "с подтверждением",
    pushover_custom_sound: "свой звук",
    pushover_device: "имя устройства (необязательно)",
    pushover_format: "форматирование (необязательно)",
    pushover_format_html: "HTML",
    pushover_format_mono: "моноширинный",
    pushover_format_none: "нет",
    pushover_high: "высокий приоритет",
    pushover_log: "уровень журнала",
    pushover_log_debug: "debug",
    pushover_log_error: "error",
    pushover_log_info: "info",
    pushover_log_none: "нет",
    pushover_log_warn: "warning",
    pushover_lowest: "самый низкий",
    pushover_message: "сообщение",
    pushover_normal: "по умолчанию",
    pushover_priority: "приоритет",
    pushover_quiet: "тихий",
    pushover_sound: "звук",
    pushover_sound_alien: "alien",
    pushover_sound_bike: "bike",
    pushover_sound_bugle: "bugle",
    pushover_sound_cashregister: "cashregister",
    pushover_sound_classical: "classical",
    pushover_sound_climb: "climb",
    pushover_sound_cosmic: "cosmic",
    pushover_sound_default: "по умолчанию",
    pushover_sound_echo: "echo",
    pushover_sound_falling: "falling",
    pushover_sound_gamelan: "gamelan",
    pushover_sound_incoming: "incoming",
    pushover_sound_intermission: "intermission",
    pushover_sound_magic: "magic",
    pushover_sound_mechanical: "mechanical",
    pushover_sound_none: "нет",
    pushover_sound_persistent: "persistent",
    pushover_sound_pianobar: "pianobar",
    pushover_sound_pushover: "pushover",
    pushover_sound_siren: "siren",
    pushover_sound_spacealarm: "spacealarm",
    pushover_sound_tugboat: "tugboat",
    pushover_sound_updown: "updown",
    pushover_tags: "теги (необязательно)",
    pushover_timestamp: "время в мс (необязательно)",
    pushover_title: "заголовок (необязательно)",
    pushover_tooltip: "Отправляет сообщение через Pushover",
    pushover_ttl: "TTL в секундах (необязательно)",
    pushover_url: "URL (необязательно)",
    pushover_url_title: "заголовок URL (необязательно)"
  };

  // src-blockly/i18n/uk.json
  var uk_default = {
    glances: "Pushover Glances",
    glances_count: "Кількість",
    glances_percent: "Відсоток",
    glances_subtext: "Другий рядок",
    glances_tooltip: "Оновлює віджет Pushover Glances",
    pushover: "Pushover",
    pushover_anyInstance: "Усі екземпляри",
    pushover_attachment: "вкладення (необов’язково)",
    pushover_confirmation: "з підтвердженням",
    pushover_custom_sound: "власний звук",
    pushover_device: "назва пристрою (необов’язково)",
    pushover_format: "форматування (необов’язково)",
    pushover_format_html: "HTML",
    pushover_format_mono: "моноширинний",
    pushover_format_none: "немає",
    pushover_high: "високий пріоритет",
    pushover_log: "рівень журналу",
    pushover_log_debug: "debug",
    pushover_log_error: "error",
    pushover_log_info: "info",
    pushover_log_none: "немає",
    pushover_log_warn: "попередження",
    pushover_lowest: "найнижчий",
    pushover_message: "повідомлення",
    pushover_normal: "за замовчуванням",
    pushover_priority: "пріоритет",
    pushover_quiet: "тихий",
    pushover_sound: "звук",
    pushover_sound_alien: "alien",
    pushover_sound_bike: "bike",
    pushover_sound_bugle: "bugle",
    pushover_sound_cashregister: "cashregister",
    pushover_sound_classical: "classical",
    pushover_sound_climb: "climb",
    pushover_sound_cosmic: "cosmic",
    pushover_sound_default: "за замовчуванням",
    pushover_sound_echo: "echo",
    pushover_sound_falling: "falling",
    pushover_sound_gamelan: "gamelan",
    pushover_sound_incoming: "incoming",
    pushover_sound_intermission: "intermission",
    pushover_sound_magic: "magic",
    pushover_sound_mechanical: "mechanical",
    pushover_sound_none: "немає",
    pushover_sound_persistent: "persistent",
    pushover_sound_pianobar: "pianobar",
    pushover_sound_pushover: "pushover",
    pushover_sound_siren: "siren",
    pushover_sound_spacealarm: "spacealarm",
    pushover_sound_tugboat: "tugboat",
    pushover_sound_updown: "updown",
    pushover_tags: "теги (необов’язково)",
    pushover_timestamp: "час у мс (необов’язково)",
    pushover_title: "заголовок (необов’язково)",
    pushover_tooltip: "Надсилає повідомлення через Pushover",
    pushover_ttl: "TTL у секундах (необов’язково)",
    pushover_url: "URL (необов’язково)",
    pushover_url_title: "заголовок URL (необов’язково)"
  };

  // src-blockly/i18n/zh-cn.json
  var zh_cn_default = {
    glances: "Pushover Glances",
    glances_count: "数量",
    glances_percent: "百分比",
    glances_subtext: "第二行",
    glances_tooltip: "更新 Pushover Glances 小组件",
    pushover: "Pushover",
    pushover_anyInstance: "所有实例",
    pushover_attachment: "附件（可选）",
    pushover_confirmation: "需确认",
    pushover_custom_sound: "自定义提示音",
    pushover_device: "设备名称（可选）",
    pushover_format: "格式（可选）",
    pushover_format_html: "HTML",
    pushover_format_mono: "等宽",
    pushover_format_none: "无",
    pushover_high: "高优先级",
    pushover_log: "日志级别",
    pushover_log_debug: "debug",
    pushover_log_error: "error",
    pushover_log_info: "info",
    pushover_log_none: "无",
    pushover_log_warn: "warning",
    pushover_lowest: "最低",
    pushover_message: "消息",
    pushover_normal: "默认",
    pushover_priority: "优先级",
    pushover_quiet: "静音",
    pushover_sound: "提示音",
    pushover_sound_alien: "alien",
    pushover_sound_bike: "bike",
    pushover_sound_bugle: "bugle",
    pushover_sound_cashregister: "cashregister",
    pushover_sound_classical: "classical",
    pushover_sound_climb: "climb",
    pushover_sound_cosmic: "cosmic",
    pushover_sound_default: "默认",
    pushover_sound_echo: "echo",
    pushover_sound_falling: "falling",
    pushover_sound_gamelan: "gamelan",
    pushover_sound_incoming: "incoming",
    pushover_sound_intermission: "intermission",
    pushover_sound_magic: "magic",
    pushover_sound_mechanical: "mechanical",
    pushover_sound_none: "无",
    pushover_sound_persistent: "persistent",
    pushover_sound_pianobar: "pianobar",
    pushover_sound_pushover: "pushover",
    pushover_sound_siren: "siren",
    pushover_sound_spacealarm: "spacealarm",
    pushover_sound_tugboat: "tugboat",
    pushover_sound_updown: "updown",
    pushover_tags: "标签（可选）",
    pushover_timestamp: "时间（毫秒，可选）",
    pushover_title: "标题（可选）",
    pushover_tooltip: "通过 Pushover 发送消息",
    pushover_ttl: "TTL（秒，可选）",
    pushover_url: "URL（可选）",
    pushover_url_title: "URL 标题（可选）"
  };

  // src-blockly/words.ts
  var Blockly4 = window.Blockly;
  var LANGUAGES = {
    de: de_default,
    en: en_default,
    es: es_default,
    fr: fr_default,
    it: it_default,
    nl: nl_default,
    pl: pl_default,
    pt: pt_default,
    ru: ru_default,
    uk: uk_default,
    "zh-cn": zh_cn_default
  };
  var README = "https://github.com/ioBroker/ioBroker.pushover/blob/master/README.md";
  function installWords() {
    Blockly4.Translate || (Blockly4.Translate = function(word, lang) {
      lang || (lang = window.systemLang);
      const entry = Blockly4.Words?.[word];
      return entry ? entry[lang || "en"] || entry.en : word;
    });
    const words = {};
    for (const [lang, texts] of Object.entries(LANGUAGES)) {
      for (const [word, text] of Object.entries(texts)) {
        if (text) {
          (words[word] || (words[word] = {}))[lang] = text;
        }
      }
    }
    Object.assign(Blockly4.Words, words);
    Blockly4.Words.pushover_help = { en: README };
    Blockly4.Words.glances_help = { en: `${README}#glances` };
  }

  // src-blockly/blockly.ts
  installWords();
  installPushover();
  installGlances();
})();
