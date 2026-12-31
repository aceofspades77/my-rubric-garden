/**
 * Google's own window for choosing files. With the scope drive.file, a file that is chosen here is opened to this app, and
 * every other file of the person stays closed. https://developers.google.com/workspace/drive/picker/guides/web-picker
 */
export type PickKind = "sheet" | "doc" | "any";
export interface Chosen {
  id: string;
  name: string;
  mime: string;
}
interface Kit {
  token: string;
  key: string;
  app: string;
}

interface View {
  setMimeTypes(types: string): View;
  setMode(mode: unknown): View;
  setIncludeFolders(yes: boolean): View;
}
interface Builder {
  setAppId(id: string): Builder;
  setDeveloperKey(key: string): Builder;
  setOAuthToken(token: string): Builder;
  setOrigin(origin: string): Builder;
  addView(view: View): Builder;
  enableFeature(feature: unknown): Builder;
  setCallback(
    f: (d: { action: string; docs?: { id: string; name: string; mimeType: string }[] }) => void,
  ): Builder;
  build(): { setVisible(yes: boolean): void };
}
interface Picker {
  PickerBuilder: new () => Builder;
  DocsView: new () => View;
  DocsViewMode: { LIST: unknown };
  Feature: { MULTISELECT_ENABLED: unknown };
  Action: { PICKED: string; CANCEL: string };
}
type WithGoogle = typeof window & {
  gapi?: { load(name: string, o: { callback: () => void; onerror: () => void }): void };
  google?: { picker?: Picker };
};

const APPS = "application/vnd.google-apps.";
const OFFICE = "application/vnd.openxmlformats-officedocument.";
const TYPES: Record<PickKind, string[]> = {
  sheet: [`${APPS}spreadsheet`],
  doc: [`${APPS}document`, `${OFFICE}wordprocessingml.document`, "application/pdf", "text/plain"],
  any: [],
};
const noWindow = () =>
  Object.assign(new Error("Google's window for choosing files did not open. Try again"), {
    code: "server_unavailable",
  });

let loading: Promise<Picker> | null = null;
function load(): Promise<Picker> {
  const w = window as WithGoogle;
  loading ??= new Promise<Picker>((ok, no) => {
    const script = document.createElement("script");
    script.src = "https://apis.google.com/js/api.js";
    script.onerror = () => no(noWindow());
    script.onload = () =>
      w.gapi?.load("picker", {
        callback: () => (w.google?.picker ? ok(w.google.picker) : no(noWindow())),
        onerror: () => no(noWindow()),
      });
    document.head.append(script);
  }).catch((e: unknown) => {
    loading = null; // so that the next press tries again
    throw e;
  });
  return loading;
}

export async function chooseFiles(
  kit: () => Promise<Kit>,
  kind: PickKind,
  many: boolean,
): Promise<Chosen[]> {
  const [{ token, key, app }, picker] = await Promise.all([kit(), load()]);
  return new Promise((done, no) => {
    const view = new picker.DocsView().setMode(picker.DocsViewMode.LIST).setIncludeFolders(true);
    if (TYPES[kind].length) view.setMimeTypes(TYPES[kind].join(","));
    const b = new picker.PickerBuilder()
      .setAppId(app)
      .setDeveloperKey(key)
      .setOAuthToken(token)
      .setOrigin(window.location.origin)
      .addView(view)
      .setCallback((d) => {
        if (d.action === picker.Action.CANCEL) done([]);
        if (d.action === "error") no(noWindow());
        if (d.action === picker.Action.PICKED)
          done((d.docs ?? []).map((f) => ({ id: f.id, name: f.name, mime: f.mimeType })));
      });
    if (many) b.enableFeature(picker.Feature.MULTISELECT_ENABLED);
    b.build().setVisible(true);
  });
}
