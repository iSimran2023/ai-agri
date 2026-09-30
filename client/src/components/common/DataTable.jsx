import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TablePagination from "@mui/material/TablePagination";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import LoadingState from "./LoadingState";

function DataTable({
  columns,
  rows,
  getRowId,
  loading = false,
  emptyMessage = "No records found.",
  pagination = true,
  page = 0,
  rowsPerPage = 8,
  total = rows.length,
  onPageChange,
  onRowsPerPageChange,
  rowsPerPageOptions = [8, 16, 32],
  serverSide = false, // rows is already the current page
}) {
  if (loading)
    return (
      <Paper variant="outlined">
        <LoadingState />
      </Paper>
    );

  const visibleRows = pagination && !serverSide
    ? rows.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
    : rows;

  return (
    <Paper variant="outlined" sx={{ overflow: "hidden" }}>
      <TableContainer sx={{ overflowX: "auto" }}>
        <Table stickyHeader aria-label="Data table">
          <TableHead>
            <TableRow>
              {columns.map((column) => (
                <TableCell key={column.key} align={column.align}>
                  {column.label}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {visibleRows.map((row, i) => (
              <TableRow hover key={getRowId(row)}>
                {columns.map((column) => (
                  <TableCell key={column.key} align={column.align}>
                    {column.render ? column.render(row, pagination ? page * rowsPerPage + i + 1 : i + 1) : row[column.key]}
                  </TableCell>
                ))}
              </TableRow>
            ))}
            {!visibleRows.length && (
              <TableRow>
                <TableCell colSpan={columns.length}>
                  <Box sx={{ py: 5, textAlign: "center" }}>
                    <Typography color="text.secondary">
                      {emptyMessage}
                    </Typography>
                  </Box>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
      {pagination && (
        <TablePagination
          component="div"
          count={total}
          page={page}
          rowsPerPage={rowsPerPage}
          onPageChange={onPageChange}
          onRowsPerPageChange={onRowsPerPageChange}
          rowsPerPageOptions={rowsPerPageOptions}
          labelRowsPerPage="Rows"
        />
      )}
    </Paper>
  );
}

export default DataTable;
