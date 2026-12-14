import React from 'react';
import type { ReactNode } from 'react';
import { Box, Table, TableBody, TableContainer } from '@vitessce/styles';
import { useStyles } from './styles.js';

export default function OptionsContainer(props: { children?: ReactNode }) {
  const {
    children,
  } = props;

  const { classes } = useStyles();

  return (
    <Box className={classes.box}>
      <TableContainer className={classes.tableContainer}>
        <Table
          size="small"
          aria-label="Menu of options available for the view"
        >
          <TableBody>
            {children}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
}
