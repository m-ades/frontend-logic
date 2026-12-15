import { useEffect } from "react";
import {
  AppBar,
  Toolbar,
  Typography,
  Box,
  Breadcrumbs,
  Link,
  IconButton,
  Button,
  Tooltip,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import {
  Menu as MenuIcon,
  MenuBook as MenuBookIcon,
  ArrowBack as ArrowBackIcon,
} from "@mui/icons-material";
import { ChevronRight } from "lucide-react";
import { Link as RouterLink, useLocation } from "react-router-dom";
import ThemeToggle from "./ThemeToggle.jsx";
import {
  useLayoutDispatch,
  useLayoutState,
  toggleSidebar,
  dismissRulesReferenceHint,
  setRulesReferenceOpen,
} from "../../context/LayoutContext.jsx";
import { useAppRuntime } from "../../hooks/useAppRuntime.js";

export default function Header({ onSignOut }) {
  const location = useLocation();
  const { courses, activeCourseId, coursesPath, getBreadcrumbInfo, isSandbox: sandbox } = useAppRuntime();
  const layoutDispatch = useLayoutDispatch();
  const { isRulesReferenceOpen, showRulesReferenceHint } = useLayoutState();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("md"));
  const activeCourse = courses.find((c) => c.id === activeCourseId);
  const pageInfo = getBreadcrumbInfo(location.pathname, location.state?.returnTo);

  useEffect(() => {
    if (!showRulesReferenceHint) return undefined;
    const timer = window.setTimeout(() => {
      dismissRulesReferenceHint(layoutDispatch);
    }, 8000);
    return () => window.clearTimeout(timer);
  }, [layoutDispatch, showRulesReferenceHint]);

  return (
    <AppBar
      position="sticky"
      sx={{
        backgroundColor: "background.paper",
        color: "text.primary",
        boxShadow: "0 1px 3px rgba(0,0,0,0.12)",
        borderBottom: "1px solid",
        borderColor: "divider",
      }}
    >
      <Toolbar sx={{ px: { xs: 1, sm: 2 }, gap: 0.5 }}>
        {isMobile && (
          <IconButton
            edge="start"
            aria-label="Open navigation"
            onClick={() => toggleSidebar(layoutDispatch)}
            sx={{ mr: 0.5 }}
          >
            <MenuIcon />
          </IconButton>
        )}
        <Box
          sx={{ flexGrow: 1, flexShrink: 1, display: "flex", alignItems: "center", gap: 1, minWidth: 0 }}
        >
          <Box sx={{ minWidth: 0, flexShrink: 1, display: "flex", alignItems: "center", overflow: "hidden" }}>
            {activeCourse ? (
              <Breadcrumbs
                separator={<ChevronRight size={16} />}
                sx={{
                  minWidth: 0,
                  maxWidth: { xs: "42vw", sm: "none" },
                  overflow: "hidden",
                  "& .MuiBreadcrumbs-ol": { flexWrap: "nowrap" },
                  "& .MuiBreadcrumbs-li": { minWidth: 0, overflow: "hidden" },
                  "& .MuiBreadcrumbs-separator": {
                    mx: { xs: 0.5, sm: 1 },
                    color: "text.disabled",
                    flexShrink: 0,
                  },
                }}
              >
                <Link
                  component={RouterLink}
                  to={coursesPath}
                  underline="hover"
                  color="text.primary"
                  variant="body1"
                  noWrap
                  sx={{ fontWeight: 600, display: "block", minWidth: 0 }}
                >
                  {activeCourse.code}{activeCourse.status === "past" && " · Archived"}
                </Link>
                <Link
                  component={RouterLink}
                  to={pageInfo.path}
                  underline="hover"
                  color="text.secondary"
                  variant="body1"
                  noWrap
                  sx={{ display: "block", minWidth: 0 }}
                >
                  {pageInfo.label}
                </Link>
              </Breadcrumbs>
            ) : (
              <Typography
                variant="body1"
                noWrap
                sx={{
                  fontWeight: 600,
                  color: "text.primary",
                  minWidth: 0,
                }}
              >
                {pageInfo.label}
              </Typography>
            )}
          </Box>
          {sandbox && (
            isMobile ? (
              <Tooltip title="Exit demo">
                <IconButton
                  onClick={onSignOut}
                  size="small"
                  aria-label="Exit demo"
                  sx={{ flexShrink: 0 }}
                >
                  <ArrowBackIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            ) : (
              <Button
                onClick={onSignOut}
                variant="outlined"
                size="small"
                startIcon={<ArrowBackIcon />}
                sx={{
                  textTransform: 'none',
                  flexShrink: 0,
                }}
              >
                Exit demo
              </Button>
            )
          )}
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 0.25, sm: 1 }, flexShrink: 0 }}>
          <Tooltip
            title={isRulesReferenceOpen ? "Close rulebook" : "Need rules or keyboard shortcuts?"}
            open={showRulesReferenceHint || undefined}
            onClose={() => dismissRulesReferenceHint(layoutDispatch)}
            placement="bottom"
            arrow
          >
            <Button
              id="rules-reference-trigger"
              onClick={() => setRulesReferenceOpen(layoutDispatch, !isRulesReferenceOpen)}
              startIcon={isRulesReferenceOpen || isMobile ? undefined : <MenuBookIcon />}
              aria-label={isRulesReferenceOpen || isMobile ? (isRulesReferenceOpen ? "Close rulebook" : "Rulebook") : undefined}
              aria-expanded={isRulesReferenceOpen}
              aria-controls="rules-reference"
              sx={{
                textTransform: 'none',
                color: 'primary.main',
                minWidth: isRulesReferenceOpen || isMobile ? 40 : undefined,
                px: isRulesReferenceOpen || isMobile ? 1 : undefined,
                backgroundColor: showRulesReferenceHint ? 'action.selected' : 'transparent',
                '&:hover': {
                  backgroundColor: 'rgba(47, 107, 255, 0.08)',
                }
              }}
            >
              {isRulesReferenceOpen || isMobile ? <MenuBookIcon /> : 'Rulebook'}
            </Button>
          </Tooltip>
          <ThemeToggle />
        </Box>
      </Toolbar>
    </AppBar>
  );
}
