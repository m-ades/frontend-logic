import { Box } from '@mui/material'

// only the active tab renders its content
export default function TabPanel({ value, index, contentSx = { pt: 1 }, children, ...other }) {
  return (
    <div role="tabpanel" hidden={value !== index} {...other}>
      {value === index && <Box sx={contentSx}>{children}</Box>}
    </div>
  )
}
