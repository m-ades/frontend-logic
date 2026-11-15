import { ListItem, ListItemButton, ListItemIcon, ListItemText } from '@mui/material'
import { Link as RouterLink, useLocation } from 'react-router-dom'
import { isPlainLinkClick } from '../../utils/linkNavigation.js'

// a plain click closes a temporary drawer or opens a collapsed one
export default function SidebarLink({ link, icon, label, isSidebarOpened, isTemporary, toggleDrawer }) {
  const { pathname } = useLocation()
  const isLinkActive = link && (pathname === link || (link !== '/' && pathname.startsWith(link + '/')))

  const handleClick = (e) => {
    if (!isPlainLinkClick(e)) return
    if (isTemporary || !isSidebarOpened) toggleDrawer()
  }

  return (
    <ListItem disablePadding>
      <ListItemButton
        component={RouterLink}
        to={link}
        aria-label={label}
        onClick={handleClick}
        selected={isLinkActive}
        sx={(theme) => ({
          borderRadius: 1,
          mb: 0.5,
          minHeight: 40,
          pl: 2,
          '&.Mui-selected': {
            backgroundColor: 'background.light',
            '&:hover': {
              backgroundColor: 'background.light',
            },
            '& .MuiListItemIcon-root': {
              color: 'primary.main',
            },
            '& .MuiListItemText-primary': {
              color: 'primary.main',
              fontWeight: 600,
            },
          },
          '&:hover': {
            backgroundColor: 'background.light',
          },
          '&:hover .MuiListItemText-primary': {
            color: theme.palette.text.primary,
            fontWeight: 500,
          },
          '&:hover .MuiListItemIcon-root': {
            color: theme.palette.text.primary,
          },
        })}
      >
        <ListItemIcon
          sx={{
            minWidth: 40,
            color: isLinkActive ? 'primary.main' : 'text.secondary',
          }}
        >
          {icon}
        </ListItemIcon>
        {isSidebarOpened && (
          <ListItemText
            primary={label}
            primaryTypographyProps={{
              fontSize: '1rem',
              fontWeight: isLinkActive ? 600 : 400,
            }}
          />
        )}
      </ListItemButton>
    </ListItem>
  )
}
