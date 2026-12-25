"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { ColorPickers } from "@/components/ColorPickers";
import { GarmentDrawing } from "@/components/GarmentDrawing";
import { SeasonPicker } from "@/components/SeasonPicker";
import { createGarmentAction } from "@/app/add/actions";
import { shrinkForUpload } from "@/lib/image-client";
import { suggestColours } from "@/lib/colors/from-photo";
import { QUICK_COLOURS } from "@/lib/colors/quick";
import { suggestSeasons, type SeasonPrecedent } from "@/lib/prendas/season-defaults";
import { validateGarmentForm, type ValidationError } from "@/lib/prendas/validation";
import {
  CATEGORIES,
  FITS_BY_CATEGORY,
  SUBTYPES_BY_CATEGORY,
  SIZES_BY_CATEGORY,
  LENGTHS_BY_CATEGORY,
  TEXTURES_BY_CATEGORY,
  PATTERNS_BY_CATEGORY,
  lengthRequired,
  canBeCropped,
  CATEGORIES_WITH_OPTIONAL_COLOR,
} from "@/lib/prendas/types";
import type { Category, Season } from "@/lib/prendas/types";
import { withUnspecified, type SelectOpt } from "@/lib/prendas/options";
import { optionLabel } from "@/lib/prendas/labels";
import {
  Checkbox,
  Chip,
  Button,
  TextButton,
  Field,
  Heading,
  Icon,
  Input,
  Select,
  Stack,
  Text,
  useToast,
} from "@/components/ui";

const NO_DETAILS = { size: "", length: "", texture: "", pattern: "", fit: "", notes: "", cropped: false };
const NO_SUGGESTION = { colours: [] as string[], offered: [] as string[] };

/** What describes the piece, asked one at a time. */
type Step = "category" | "subtype" | "length";

function Question({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Stack as="section" gap={4}>
      <Heading level="title" as="h2">
        {title}
      </Heading>
      {children}
    </Stack>
  );
}

export function AddForm({ precedents }: { precedents: SeasonPrecedent[] }) {
  const router = useRouter();
  const toast = useToast();
  const t = useTranslations("form");
  const tLabel = useTranslations("labels");
  const tPhoto = useTranslations("photo");
  const tError = useTranslations("errors");

  const formRef = useRef<HTMLFormElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [category, setCategory] = useState<Category | "">("");
  const [subtype, setSubtype] = useState("");
  const [trouserLength, setTrouserLength] = useState("");
  const [details, setDetails] = useState(NO_DETAILS);
  const [detailsOpen, setDetailsOpen] = useState(false);
  // null = not touched: the suggestion shows, and follows the type.
  const [chosenSeasons, setChosenSeasons] = useState<Season[] | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [error, setError] = useState<ValidationError | null>(null);
  // An answered step opened again to change it.
  const [reopened, setReopened] = useState<Step | null>(null);
  const [saving, setSaving] = useState<"garment" | "photo" | null>(null);

  // The colours currently in the form, and the ones the last photo
  // suggested. A suggestion only ever replaces an empty list or the
  // previous suggestion, never a colour the person chose.
  const [colours, setColours] = useState<string[]>([]);
  const [suggestion, setSuggestion] = useState({ key: 0, ...NO_SUGGESTION });
  const coloursRef = useRef<string[]>([]);
  const suggestedRef = useRef<string[]>([]);
  // The photo on screen: a slow reading of an earlier one must not land on
  // this one, or on the next piece.
  const photoTurn = useRef(0);

  const seasons =
    chosenSeasons ?? suggestSeasons(precedents, { category, subtype, length: trouserLength });
  const asksLength = category !== "" && lengthRequired(category);
  const unanswered: Step | null = !category
    ? "category"
    : !subtype
      ? "subtype"
      : asksLength && !trouserLength
        ? "length"
        : null;
  const step = reopened ?? unanswered;
  const described = step === null;
  const ready =
    described &&
    (colours.length > 0 || (category !== "" && CATEGORIES_WITH_OPTIONAL_COLOR.has(category)));

  // An answered step leaves the page with the button that had the focus:
  // hand it to what comes next, or a keyboard starts again from the top.
  const nextRef = useRef<HTMLDivElement>(null);
  const lastStep = useRef(step);
  useEffect(() => {
    if (lastStep.current === step) return;
    lastStep.current = step;
    nextRef.current?.focus({ preventScroll: true });
  }, [step]);

  function changeColours(next: string[]) {
    coloursRef.current = next;
    setColours(next);
  }

  function changeCategory(next: Category) {
    setReopened(null);
    if (next === category) return;
    setCategory(next);
    setSubtype("");
    setTrouserLength("");
    setDetails((d) => ({ ...NO_DETAILS, notes: d.notes }));
  }

  function changePhoto(file: File | null) {
    photoTurn.current++;
    if (photoUrl) URL.revokeObjectURL(photoUrl);
    setPhoto(file);
    setPhotoUrl(file ? URL.createObjectURL(file) : null);
    // Emptied so that picking the same file again still fires a change.
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handleFile(file: File | undefined) {
    if (!file) return;
    changePhoto(file);
    const turn = photoTurn.current;
    const found = await suggestColours(file);
    if (turn !== photoTurn.current) return;
    const current = coloursRef.current;
    const untouched =
      current.length === 0 ||
      (current.length === suggestedRef.current.length &&
        current.every((c, i) => c === suggestedRef.current[i]));
    if (found.length === 0 || !untouched) return;
    // Only the dominant colour goes in. The others are offered, one tap
    // each: a photo finds a shadow, a trim or a bit of the background as
    // easily as a second colour, and every colour a piece has narrows the
    // palettes it can combine in, so a wrong one costs matches silently.
    const [dominant, ...others] = found;
    suggestedRef.current = [dominant];
    changeColours([dominant]);
    setSuggestion((s) => ({ key: s.key + 1, colours: [dominant], offered: others }));
  }

  /** Ready for the next piece. The type and its seasons stay: people go
   * through a drawer of the same thing, and changing them is one tap. */
  function startNext() {
    changePhoto(null);
    suggestedRef.current = [];
    changeColours([]);
    setSuggestion((s) => ({ key: s.key + 1, ...NO_SUGGESTION }));
    setDetails(NO_DETAILS);
    setDetailsOpen(false);
    window.scrollTo({ top: 0 });
  }

  async function uploadPhoto(id: string, file: File): Promise<boolean> {
    const body = new FormData();
    body.append("file", await shrinkForUpload(file));
    try {
      return (await fetch(`/api/garments/${id}/image`, { method: "POST", body })).ok;
    } catch {
      return false;
    }
  }

  async function save(another: boolean) {
    if (saving || !formRef.current) return;
    const data = new FormData(formRef.current);
    const checked = validateGarmentForm(data);
    setError(checked.ok ? null : checked.error);
    if (!checked.ok) return;
    setSaving("garment");
    try {
      const result = await createGarmentAction(data);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      let photoSaved = true;
      if (photo) {
        setSaving("photo");
        photoSaved = await uploadPhoto(result.id, photo);
      }
      if (photoSaved) toast.show(t("saved"), "success");
      else toast.show(tPhoto("savedWithoutPhoto"), "danger");
      if (another) startNext();
      // With every season, not the current one it opens with: a summer piece added in
      // winter would be saved and nowhere to be seen. Newest comes first.
      else router.replace("/armari?season=");
    } catch {
      toast.show(t("saveFailed"), "danger");
    } finally {
      setSaving(null);
    }
  }

  const detail = (key: "size" | "length" | "texture" | "pattern" | "fit", label: string, options: SelectOpt[]) =>
    options.length > 0 && (
      <Field label={label}>
        <Select
          name={key}
          ariaLabel={label}
          value={details[key]}
          onChange={(v) => setDetails((d) => ({ ...d, [key]: v }))}
          options={withUnspecified(t("unspecified"), options)}
        />
      </Field>
    );

  const lengths = category
    ? LENGTHS_BY_CATEGORY[category].map((l) => ({ value: l, label: optionLabel(tLabel, "length", l) }))
    : [];
  const hasDetails = category !== "" && SIZES_BY_CATEGORY[category].length > 0;

  const fromPhoto =
    suggestion.colours.length > 0 &&
    colours.length === suggestion.colours.length &&
    colours.every((c, i) => c === suggestion.colours[i]);

  const answers: { step: Step; label: string }[] = [];
  if (category) answers.push({ step: "category", label: t(`kind.${category}`) });
  if (subtype) answers.push({ step: "subtype", label: optionLabel(tLabel, "subtype", subtype) });
  if (trouserLength) answers.push({ step: "length", label: optionLabel(tLabel, "length", trouserLength) });

  return (
    // Not a form `action`: React resets the fields when one ends, and a
    // refused form must keep what was typed.
    <form
      ref={formRef}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void save(false);
      }}
      className="flex flex-col gap-7"
    >
      <input type="hidden" name="category" value={category} />
      <input type="hidden" name="subtype" value={subtype} />
      {asksLength && <input type="hidden" name="length" value={trouserLength} />}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        aria-label={tPhoto("label")}
        className="hidden"
        onChange={(e) => void handleFile(e.target.files?.[0])}
      />

      {/* The piece so far: its photo or its drawing, and the answers, each
          a tap away from being changed. */}
      <div className="flex items-start gap-5">
        <button
          type="button"
          aria-label={photo ? tPhoto("change") : tPhoto("add")}
          onClick={() => fileInputRef.current?.click()}
          className="flex h-36 w-32 flex-shrink-0 flex-col items-center justify-center gap-2 border border-border text-text-secondary outline-none transition-colors hover:border-text-primary hover:text-text-primary focus-visible:ring-1 focus-visible:ring-focus-ring"
        >
          {photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photoUrl} alt="" className="h-full w-full object-cover" />
          ) : category ? (
            <GarmentDrawing piece={{ category, subtype, length: trouserLength }} colours={colours} className="h-28 w-28 text-text-primary" />
          ) : (
            <>
              <Icon name="camera" size={24} />
              <span className="type-caption px-2 text-center">{tPhoto("label")}</span>
            </>
          )}
        </button>
        <div className="flex min-w-0 flex-1 flex-col items-start">
          {answers.map((a) => (
            <button
              key={a.step}
              type="button"
              aria-label={t("changeAnswer", { answer: a.label })}
              aria-expanded={step === a.step}
              onClick={() => setReopened(step === a.step && unanswered !== a.step ? null : a.step)}
              className="flex min-h-11 w-full items-center justify-between gap-3 border-b border-border text-left font-serif text-base outline-none transition-colors hover:border-text-primary focus-visible:ring-1 focus-visible:ring-focus-ring"
            >
              <span className="min-w-0 truncate">{a.label}</span>
              <Icon
                name="chevron-down"
                size={14}
                className={`flex-shrink-0 text-text-secondary transition-transform ${step === a.step ? "rotate-180" : ""}`}
              />
            </button>
          ))}
          {photo ? (
            <TextButton type="button" tone="secondary" onClick={() => changePhoto(null)}>
              {tPhoto("removeCurrent")}
            </TextButton>
          ) : (
            category && (
              <TextButton type="button" tone="secondary" onClick={() => fileInputRef.current?.click()}>
                {tPhoto("add")}
              </TextButton>
            )
          )}
        </div>
      </div>

      <div ref={nextRef} tabIndex={-1} key={step ?? "rest"} className="panel-enter flex flex-col gap-7 outline-none">
        {step === "category" && (
          <Question title={t("ask.category")}>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {CATEGORIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={c === category}
                  onClick={() => changeCategory(c)}
                  className={`flex min-h-32 flex-col items-center justify-center gap-2 border px-2 py-4 text-center font-serif text-base leading-tight outline-none transition-[background-color,border-color,transform] duration-[var(--duration-base)] hover:bg-elevated active:scale-[0.98] focus-visible:ring-1 focus-visible:ring-focus-ring ${
                    c === category ? "border-text-primary bg-elevated" : "border-border-strong"
                  }`}
                >
                  <GarmentDrawing piece={{ category: c }} className="h-16 w-16" />
                  {t(`kind.${c}`)}
                </button>
              ))}
            </div>
          </Question>
        )}

        {step === "subtype" && category && (
          <Question title={t("ask.subtype")}>
            <div className="flex flex-wrap gap-2">
              {SUBTYPES_BY_CATEGORY[category].map((s) => (
                <Chip
                  key={s}
                  selected={s === subtype}
                  onClick={() => {
                    setSubtype(s);
                    setReopened(null);
                  }}
                >
                  {optionLabel(tLabel, "subtype", s)}
                </Chip>
              ))}
            </div>
          </Question>
        )}

        {step === "length" && (
          <Question title={t("ask.length")}>
            <div className="grid grid-cols-2 gap-2">
              {lengths.map((l) => (
                <Chip
                  key={l.value}
                  selected={l.value === trouserLength}
                  onClick={() => {
                    setTrouserLength(l.value);
                    setReopened(null);
                  }}
                >
                  {l.label}
                </Chip>
              ))}
            </div>
          </Question>
        )}

        {described && (
          <Question title={t("ask.colour")}>
            <ColorPickers
              key={suggestion.key}
              // What is chosen, not what was suggested: this unmounts while
              // an earlier answer is being changed.
              initialColors={colours}
              offered={suggestion.offered.filter((c) => !colours.includes(c))}
              quick={QUICK_COLOURS}
              onChange={changeColours}
              note={fromPhoto ? t("colorsFromPhoto") : undefined}
            />
          </Question>
        )}
      </div>

      {ready && (
        <div className="panel-enter flex flex-col gap-7">
          <Question title={t("ask.seasons")}>
            <SeasonPicker value={seasons} onChange={setChosenSeasons} />
          </Question>

          <div className="border-t border-border">
            <button
              type="button"
              aria-expanded={detailsOpen}
              onClick={() => setDetailsOpen((v) => !v)}
              className="flex min-h-12 w-full items-center justify-between font-serif text-base outline-none focus-visible:ring-1 focus-visible:ring-focus-ring"
            >
              {t("details")}
              <Icon
                name="chevron-down"
                size={16}
                className={`transition-transform ${detailsOpen ? "rotate-180" : ""}`}
              />
            </button>
            {/* Hidden, not unmounted: what was filled in is still sent. */}
            <div hidden={!detailsOpen}>
              <Stack gap={5} className="pt-3">
                {category && hasDetails && (
                  <>
                    {detail("size", t("size"), SIZES_BY_CATEGORY[category].map((s) => ({ value: s, label: s })))}
                    {!asksLength && detail("length", t("sleeve"), lengths)}
                    {detail("texture", t("texture"), TEXTURES_BY_CATEGORY[category].map((x) => ({ value: x, label: tLabel(`texture.${x}`) })))}
                    {detail("pattern", t("pattern"), PATTERNS_BY_CATEGORY[category].map((p) => ({ value: p, label: tLabel(`pattern.${p}`) })))}
                    {detail("fit", t("fit"), FITS_BY_CATEGORY[category].map((f) => ({ value: f, label: optionLabel(tLabel, "fit", f) })))}
                  </>
                )}
                {category && canBeCropped(category) && (
                  <Checkbox
                    name="cropped"
                    label={t("cropped")}
                    className="min-h-11"
                    checked={details.cropped}
                    onChange={(e) => {
                      const cropped = e.target.checked;
                      setDetails((d) => ({ ...d, cropped }));
                    }}
                  />
                )}
                <Field label={t("notes")} htmlFor="notes">
                  <Input
                    id="notes"
                    name="notes"
                    value={details.notes}
                    onChange={(e) => {
                      const notes = e.target.value;
                      setDetails((d) => ({ ...d, notes }));
                    }}
                  />
                </Field>
              </Stack>
            </div>
          </div>

          {error && (
            <Text variant="small" italic as="p" role="alert" className="font-serif text-danger">
              {tError(error)}
            </Text>
          )}

          <div className="flex flex-col gap-3 sm:flex-row">
            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={saving !== null}
              loadingText={saving === "photo" ? tPhoto("uploadingPhoto") : t("saving")}
            >
              {t("save")}
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="lg"
              disabled={saving !== null}
              onClick={() => void save(true)}
            >
              {t("saveAndAdd")}
            </Button>
          </div>
        </div>
      )}
    </form>
  );
}
