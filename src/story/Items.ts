export type Category = "Keys" | "Keycards" | "Batteries" | "Fuses" | "Quest Items" | "Documents" | "Audio Logs";

export interface ItemDef {
  name: string;
  cat: Category;
  desc: string;
  text?: string;
}

export const ITEMS: Record<string, ItemDef> = {
  fuse_g1: { name: "Ground-floor Fuse", cat: "Fuses", desc: "A ceramic fuse left on the reception desk." },
  fuse_g2: { name: "Ground-floor Fuse", cat: "Fuses", desc: "A spare fuse from a ward cabinet." },
  floor_plan: {
    name: "Hospital Floor Plan", cat: "Documents", desc: "A visitor map torn from the lobby wall.",
    text: `ST. AUBREY MEMORIAL HOSPITAL — VISITOR MAP

GROUND FLOOR
  Reception & Waiting Area ........ you are here
  Patient Ward (Rooms 101–106) .... through the NORTH doors
  West Corridor ................... end of the ward, turn left

WEST CORRIDOR: CLOSED TO THE PUBLIC

Someone has scratched a line underneath the West Corridor with something sharp, and written:
"there is no basement on this map. there is a basement."`,
  },
  closure_report: {
    name: "Hospital Closure Report", cat: "Documents", desc: "Official report found at reception.",
    text: `REGIONAL HEALTH AUTHORITY — CLOSURE REPORT 94-118

St. Aubrey Memorial Hospital ceased operations following a failure of the heating plant. No patients or staff were harmed. The building has been sealed pending structural review.

Addendum (handwritten):
"Heating plant? The heating plant was replaced that spring. Forty-one people clocked in for the night shift on the 17th. I counted the cards. Nobody clocked out."`,
  },
  patient07: {
    name: "Patient 07 Observation Record", cat: "Documents", desc: "A torn patient file from Room 103.",
    text: `OBSERVATION RECORD — PATIENT 07

Day 3: Patient reports a "tall man standing inside the wall". Vitals normal.
Day 9: Patient no longer sleeps. Says it is "learning the shape of us".
Day 12: Scratches found on the inside of the door AND the outside. Room was locked all night.
Day 15: Dr. Vale requests transfer of Patient 07 to the research level.
Day 16: Transfer completed. 

Margin note: "He kept asking who turned the machine on before we built it."`,
  },
  evelyn_notes: {
    name: "Dr. Evelyn's Research Notes", cat: "Documents", desc: "Evelyn Vale's working notebook.",
    text: `E. VALE — NOTES, PROCESSOR PROGRAM

The processor was meant to recover energy from spent isotopes. Instead the core registers a second signal — a mass with no volume, reading from beneath the foundations. It was here before the first brick.

We did not create it. We gave it a door.

I have changed the deep-lab keypad. So none of us forget:
   first two digits — the number of our patient.
   last two digits — the hour the containment failed.

Do not let it persuade you that the machine can unmake it.`,
  },
  security_report: {
    name: "Security Incident Report", cat: "Documents", desc: "Filed by the night guard.",
    text: `SECURITY INCIDENT REPORT — Officer D. Reyes

22:51  Camera 1 shows Dr. Marsh talking to an empty corner.
23:14  CONTAINMENT FAILURE. All lights red. Isolation door bent outward.
23:16  Sealed the deep wing. Three scientists still inside.
23:30  It does not see well in the dark. It HEARS. It heard me drop my keys from two rooms away.
23:41  I hid in a locker. It stood outside breathing for nine minutes, then left. It did not see me go in.

If you find this: do not run unless it has already seen you.`,
  },
  access_log: {
    name: "Research Facility Access Log", cat: "Documents", desc: "A printed access log and directory.",
    text: `SUBLEVEL B — ACCESS LOG / DIRECTORY

NORTH SIDE (west to east): Bio Lab · Isolation · Generator Room · Storage · Control Room
SOUTH SIDE (west to east): Technical Office · Security · Fall Shaft · Research Lab · Data Archive
EAST END: Security door → Processor Hall (senior card + code)
WEST END: Pump Room → storm drain

Last entries:
 E. VALE      Control Room     23:09
 T. MARSH     Processor Hall   23:12
 D. REYES     Security         23:17
 ???          ALL DOORS        23:14`,
  },
  containment_protocol: {
    name: "Emergency Containment Protocol", cat: "Documents", desc: "Procedures for power loss on Sublevel B.",
    text: `EMERGENCY CONTAINMENT PROTOCOL — AUXILIARY POWER

1. The maintenance key is held in the Data Archive cabinet. It opens the Generator Room.
2. Two 30A fuses are kept apart on purpose (Research Lab bench / Storage).
3. Fit BOTH fuses into the fuse box in the Generator Room.
4. The generator drive belt is removed during shutdown (spares in Storage).
5. Start the generator in this order, and no other:
        FUEL  →  COOLANT  →  IGNITION

A wrong sequence vents the manifold. It is very loud.`,
  },
  processor_warning: {
    name: "Nuclear Processor Warning", cat: "Documents", desc: "Dr. Marsh's handwritten warning, crossed out and rewritten.",
    text: `WARNING — READ BEFORE OPERATING THE PROCESSOR

[crossed out] The processor will collapse the anomaly if restarted.

I wrote that. I believed it because IT told me, in my daughter's voice.

A restart does not collapse the anomaly. It completes the join. The machine is a lung and we are asking it to breathe for the thing below.

If you want to live, leave it dark. The old storm drain runs from the Pump Room to the surface. Water keeps it slow.`,
  },
  operating_procedure: {
    name: "Processor Operating Procedure", cat: "Documents", desc: "Restart checklist from the processor hall.",
    text: `PROCESSOR RESTART CHECKLIST (signed T. Marsh)

 1. Restore auxiliary power.
 2. Seat three (3) isotope cells in the console. Cells are stored in the Data Archive, the Bio Lab, and the Processor Hall racks.
 3. Enter the control authorization code. (See my last recording.)
 4. Engage.

"It will end," Marsh has written under step 4. The pen went through the paper.`,
  },
  sewer_blueprint: {
    name: "Sewer Maintenance Blueprint", cat: "Documents", desc: "Drainage schematic from the technical office.",
    text: `DRAINAGE BLUEPRINT — SHEET 7

PUMP ROOM (west end of Sublevel B)
  * Locked. Key held by Security (desk drawer).
  * Flood gate is held shut by water pressure.
  * Fit the VALVE HANDLE (last used in Isolation) to the main wheel and turn to drain.

STORM DRAIN
  From the gate: straight to the end, turn LEFT, then take the next RIGHT, then RIGHT again to the surface ladder.

Pencil note: "Anything heavy moves slowly in water. So will you."`,
  },
  tape1: {
    name: "Audio Log — Dr. Vale", cat: "Audio Logs", desc: "Cassette recording, 23:02.",
    text: `"...it's Evelyn. The signal is answering us now. I ask it a question and the core temperature changes. Marsh is delighted. Marsh says it wants to help us switch it off. 
Why would anything want that?
If I don't come out of the control room, my access card stays in the console. Don't let it have the card."`,
  },
  tape2: {
    name: "Audio Log — Dr. Marsh", cat: "Audio Logs", desc: "Cassette recording, 23:12.",
    text: `"...Marsh. Processor hall. She is wrong, it ENDS if we restart it, it told me it ends. Authorization for the console is one, nine, eight, six. The year we first heard it breathing. One nine eight six. 
...who's there? ...Evelyn? Evelyn, why are you so tall—"`,
  },
  maint_key: { name: "Maintenance Key", cat: "Keys", desc: "Opens the Generator Room." },
  pump_key: { name: "Pump Room Key", cat: "Keys", desc: "Stamped PUMP — B WEST." },
  staff_badge: { name: "Staff Badge", cat: "Keycards", desc: "Level-1 badge: T. ORTEGA, Research Assistant. Opens Security." },
  senior_card: { name: "Senior Access Card", cat: "Keycards", desc: "E. VALE — full clearance." },
  battery: { name: "Spare Battery", cat: "Batteries", desc: "Press R to reload the flashlight." },
  fuse1: { name: "30A Fuse (A)", cat: "Fuses", desc: "A ceramic cartridge fuse." },
  fuse2: { name: "30A Fuse (B)", cat: "Fuses", desc: "A ceramic cartridge fuse." },
  drive_belt: { name: "Generator Drive Belt", cat: "Quest Items", desc: "A thick rubber belt." },
  valve_handle: { name: "Valve Handle", cat: "Quest Items", desc: "A heavy iron hand-wheel." },
  core1: { name: "Isotope Cell I", cat: "Quest Items", desc: "Warm. It hums when you hold it." },
  core2: { name: "Isotope Cell II", cat: "Quest Items", desc: "Warm. It hums when you hold it." },
  core3: { name: "Isotope Cell III", cat: "Quest Items", desc: "Warm. It hums when you hold it." },
};

/** Ids of batteries placed in the world all resolve to the "battery" definition. */
export function itemDef(id: string): ItemDef {
  return ITEMS[id.startsWith("battery") ? "battery" : id];
}
