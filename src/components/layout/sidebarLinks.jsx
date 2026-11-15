import {
  Dashboard as DashboardIcon,
  Assignment as AssignmentIcon,
  Psychology as PracticeIcon,
  AutoStories as TextbookIcon,
  Grade as GradeIcon,
  MenuBook as GradebookIcon,
  FactCheck as RosterIcon,
  ContactSupport as ContactIcon,
  AdminPanelSettings as ControlsIcon,
} from "@mui/icons-material";

const sidebarLinks = (entries) => entries.map(([label, link, Icon], id) => ({ id, label, link, icon: <Icon /> }));

// both roles open with the same three pages
const shared = [
  ["Dashboard", "/dashboard", DashboardIcon],
  ["Assignments", "/assignments", AssignmentIcon],
  ["Practice", "/practice", PracticeIcon],
];

export const studentSidebarLinks = sidebarLinks([
  ...shared,
  ["Textbook", "/textbook", TextbookIcon],
  ["Grades", "/grades", GradeIcon],
  ["Contact", "/contact", ContactIcon],
]);

export const instructorSidebarLinks = sidebarLinks([
  ...shared,
  ["Textbook", "/textbook-links", TextbookIcon],
  ["Gradebook", "/gradebook", GradebookIcon],
  ["Roster", "/roster", RosterIcon],
  ["Contact", "/contact", ContactIcon],
  ["Course Controls", "/controls", ControlsIcon],
]);
