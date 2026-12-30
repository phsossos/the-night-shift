/** An objective is complete when every listed flag is set. Flags are only set by real world events. */
export interface Objective {
  text: string;
  flags: string[];
  count?: boolean;
}
export interface Mission {
  id: string;
  title: string;
  desc: string;
  objectives: Objective[];
}

export const MISSIONS: Mission[] = [
  {
    id: "m1", title: "ENTER THE HOSPITAL", desc: "Just another abandoned building to document.",
    objectives: [
      { text: "Open the hospital gate", flags: ["door_gate"] },
      { text: "Find the main entrance", flags: ["at_lobby"] },
      { text: "Explore the reception desk", flags: ["got_closure_report"] },
      { text: "Find the hospital floor plan", flags: ["got_floor_plan"] },
    ],
  },
  {
    id: "m2", title: "EXPLORE THE PATIENT WARD", desc: "Someone has been here recently.",
    objectives: [
      { text: "Go to the patient ward", flags: ["at_ward"] },
      { text: "Inspect patient rooms", flags: ["room_101", "room_102", "room_104"], count: true },
      { text: "Find the old patient file (Room 103)", flags: ["got_patient07"] },
      { text: "Examine the unusual traces in the corridor", flags: ["saw_scratches"] },
      { text: "Restore power (2 fuses, main breaker)", flags: ["surf_power"] },
      { text: "Unbar the West Corridor", flags: ["door_west"] },
    ],
  },
  {
    id: "m3", title: "THE COLLAPSE", desc: "The corridor the map says is closed.",
    objectives: [
      { text: "Explore the sealed corridor", flags: ["at_westcorr"] },
      { text: "Inspect the equipment room", flags: ["tile_lifted"] },
      { text: "Find the source of the noise", flags: ["fell"] },
    ],
  },
  {
    id: "m4", title: "UNKNOWN TERRITORY", desc: "This floor is not on any map.",
    objectives: [
      { text: "Check your flashlight (press F)", flags: ["checked_light"] },
      { text: "Leave the collapse area", flags: ["door_fallroom"] },
      { text: "Explore the first research lab", flags: ["at_lab"] },
      { text: "Pick up the abandoned staff badge", flags: ["got_staff_badge"] },
    ],
  },
  {
    id: "m5", title: "THE MISSING SCIENTISTS", desc: "Find out what happened on the night shift.",
    objectives: [
      { text: "Find the scientists' research notes", flags: ["got_evelyn_notes"] },
      { text: "Examine the blood trail in the corridor", flags: ["saw_blood"] },
      { text: "Find Dr. Ortega (west end of the corridor)", flags: ["first_reveal"] },
      { text: "Find an audio recording", flags: ["got_tape1"] },
      { text: "Locate the control room (directory in Security)", flags: ["got_access_log"] },
    ],
  },
  {
    id: "m6", title: "RESTORE AUXILIARY POWER", desc: "Nothing electronic will open without power.",
    objectives: [
      { text: "Find the maintenance key", flags: ["got_maint_key"] },
      { text: "Collect the missing fuses", flags: ["got_fuse1", "got_fuse2"], count: true },
      { text: "Open the fuse box", flags: ["fusebox_open"] },
      { text: "Insert both fuses", flags: ["fuses_in"] },
      { text: "Fit the belt and start the generator", flags: ["power_on"] },
    ],
  },
  {
    id: "m7", title: "THE ENTITY", desc: "The cameras are back. Something is moving.",
    objectives: [
      { text: "Reach the Security room", flags: ["at_security"] },
      { text: "Check the camera terminal", flags: ["saw_cameras"] },
      { text: "Release the shutter on a route it is NOT watching", flags: ["route_released"] },
    ],
  },
  {
    id: "m8", title: "RESEARCH ACCESS", desc: "The deep wing is behind the eastern security door.",
    objectives: [
      { text: "Take the senior access card (Control Room)", flags: ["got_senior_card"] },
      { text: "Open the deep research door (code + card)", flags: ["door_deep"] },
      { text: "Find the nuclear processor", flags: ["at_reactor"] },
    ],
  },
];

export const ROUTE_A: Objective[] = [
  { text: "Read the processor warning", flags: ["got_processor_warning"] },
  { text: "Read the operating procedure", flags: ["got_operating_procedure"] },
  { text: "Collect isotope cells", flags: ["got_core1", "got_core2", "got_core3"], count: true },
  { text: "Obtain the authorization code (recording)", flags: ["got_tape2"] },
  { text: "Seat the cells and engage the console", flags: ["processor_started"] },
];

export const ROUTE_B: Objective[] = [
  { text: "Find the drainage blueprint (Technical Office)", flags: ["got_sewer_blueprint"] },
  { text: "Find the pump room key", flags: ["got_pump_key"] },
  { text: "Find the valve handle", flags: ["got_valve_handle"] },
  { text: "Turn the valve and drain the flood gate", flags: ["drained"] },
  { text: "Cross the storm drain to the surface", flags: ["escaped"] },
];
