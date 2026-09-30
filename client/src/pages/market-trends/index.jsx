import { useEffect, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Dialog from "@mui/material/Dialog";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import FormControl from "@mui/material/FormControl";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import InputLabel from "@mui/material/InputLabel";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import Snackbar from "@mui/material/Snackbar";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import AddIcon from "@mui/icons-material/Add";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlineOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import LocationOnOutlinedIcon from "@mui/icons-material/LocationOnOutlined";
import RefreshIcon from "@mui/icons-material/Refresh";
import SearchIcon from "@mui/icons-material/Search";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import DataTable from "../../components/common/DataTable";
import EmptyState from "../../components/common/EmptyState";
import ErrorState from "../../components/common/ErrorState";
import MarketForm from "../../components/forms/MarketForm";
import authService from "../../services/authService";
import marketsService from "../../services/marketsService";

function MarketTrends() {
  const isAdmin = authService.getSession()?.user?.role === "admin";
  const [markets, setMarkets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState("create");
  const [selectedMarket, setSelectedMarket] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [viewTarget, setViewTarget] = useState(null);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [total, setTotal] = useState(null);
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [feedback, setFeedback] = useState({
    open: false,
    severity: "success",
    message: "",
  });

  const loadMarkets = async (showRefresh = false) => {
    setError("");
    // Full-table spinner only on first load; later fetches keep the table up.
    if (showRefresh || total !== null) setRefreshing(true);
    else setLoading(true);
    try {
      const result = await marketsService.page({
        page: page + 1,
        limit: rowsPerPage,
        search: debouncedSearch || undefined,
        status: status === "all" ? undefined : status,
      });
      if (!result.items?.length && page > 0) return setPage(page - 1); // emptied the last page
      setMarkets(result.items || []);
      setTotal(result.total ?? 0);
    } catch (requestError) {
      setError(requestError.message || "Unable to load markets.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    loadMarkets();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, rowsPerPage, debouncedSearch, status]);

  const openCreate = () => {
    setSelectedMarket(null);
    setFormMode("create");
    setFormOpen(true);
  };
  const openEdit = (market) => {
    setSelectedMarket(market);
    setFormMode("edit");
    setFormOpen(true);
  };

  const editFormValue = selectedMarket
    ? {
        name: selectedMarket.name,
        state: selectedMarket.state,
        district: selectedMarket.district || "",
        isActive: selectedMarket.is_active,
      }
    : null;

  const handleSave = async (form) => {
    setSubmitting(true);
    try {
      if (formMode === "edit")
        await marketsService.update(selectedMarket.id, form);
      else await marketsService.create(form);
      setFormOpen(false);
      await loadMarkets(true);
      setFeedback({
        open: true,
        severity: "success",
        message:
          formMode === "edit"
            ? "Market updated successfully."
            : "Market added successfully.",
      });
    } catch (requestError) {
      setFeedback({
        open: true,
        severity: "error",
        message: requestError.message || "Unable to save market.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await marketsService.remove(deleteTarget.id);
      setDeleteTarget(null);
      await loadMarkets(true);
      setFeedback({
        open: true,
        severity: "success",
        message: "Market deleted successfully.",
      });
    } catch (requestError) {
      setFeedback({
        open: true,
        severity: "error",
        message: requestError.message || "Unable to delete market.",
      });
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    { key: "sno", label: "S.No", render: (_, rowNumber) => rowNumber },
    {
      key: "name",
      label: "Market Name",
      render: (market) => (
        <Typography fontWeight={700}>{market.name}</Typography>
      ),
    },
    { key: "state", label: "State" },
    { key: "district", label: "District", render: (market) => market.district || "-" },
    {
      key: "status",
      label: "Status",
      render: (market) => (
        <Chip
          size="small"
          label={market.is_active ? "Active" : "Inactive"}
          color={market.is_active ? "success" : "default"}
          variant="outlined"
        />
      ),
    },
    {
      key: "actions",
      label: "Actions",
      render: (market) => (
        <Stack direction="row" spacing={0.5}>
          <Tooltip title="View">
            <IconButton
              onClick={() => setViewTarget(market)}
              aria-label={`View ${market.name}`}
              size="small"
            >
              <VisibilityOutlinedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          {isAdmin && (
            <Tooltip title="Edit">
              <IconButton
                onClick={() => openEdit(market)}
                aria-label={`Edit ${market.name}`}
                size="small"
              >
                <EditOutlinedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
          {isAdmin && (
            <Tooltip title="Delete">
              <IconButton
                onClick={() => setDeleteTarget(market)}
                aria-label={`Delete ${market.name}`}
                size="small"
                color="error"
              >
                <DeleteOutlineIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
        </Stack>
      ),
    },
  ];

  return (
    <Stack spacing={3} sx={{ pb: 4 }}>
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: { xs: "flex-start", md: "center" },
          gap: 2,
          flexWrap: "wrap",
        }}
      >
        <Box>
          <Typography
            variant="overline"
            color="primary.main"
            fontWeight={700}
            letterSpacing=".12em"
          >
            Market directory
          </Typography>
          <Typography
            variant="h3"
            sx={{
              fontWeight: 700,
              color: "#173f35",
              fontSize: { xs: "2rem", md: "2.65rem" },
            }}
          >
            Market Management
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 0.75 }}>
            Manage agricultural markets and locations used for price monitoring.
          </Typography>
        </Box>
        {isAdmin && (
          <Button
            onClick={openCreate}
            variant="contained"
            startIcon={<AddIcon />}
            sx={{ textTransform: "none", fontWeight: 700, borderRadius: 2 }}
          >
            Add Market
          </Button>
        )}
      </Box>

      {error ? (
        <ErrorState message={error} onRetry={() => loadMarkets()} />
      ) : !loading && total === 0 && !debouncedSearch && status === "all" ? (
        <EmptyState
          icon={LocationOnOutlinedIcon}
          title="No markets added yet"
          description={
            isAdmin
              ? "Add a market location to organize price monitoring by region."
              : "No markets have been added yet. Check back once an administrator adds one."
          }
          action={
            isAdmin && (
              <Button
                onClick={openCreate}
                variant="contained"
                startIcon={<AddIcon />}
                sx={{ textTransform: "none" }}
              >
                Add Market
              </Button>
            )
          }
        />
      ) : (
        <>
          <Stack
            direction={{ xs: "column", md: "row" }}
            spacing={1.5}
            alignItems={{ md: "center" }}
          >
            <TextField
              label="Search markets"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(0);
              }}
              size="small"
              sx={{ flex: 1, minWidth: 220 }}
              slotProps={{ input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon fontSize="small" />
                  </InputAdornment>
                ),
              } }}
            />
            <FormControl size="small" sx={{ minWidth: 150 }}>
              <InputLabel id="market-status-label">Filter</InputLabel>
              <Select
                labelId="market-status-label"
                label="Filter"
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value);
                  setPage(0);
                }}
              >
                <MenuItem value="all">All statuses</MenuItem>
                <MenuItem value="active">Active only</MenuItem>
                <MenuItem value="inactive">Inactive only</MenuItem>
              </Select>
            </FormControl>
            <Tooltip title="Refresh markets">
              <span>
                <IconButton
                  onClick={() => loadMarkets(true)}
                  disabled={refreshing}
                  aria-label="Refresh markets"
                >
                  <RefreshIcon />
                </IconButton>
              </span>
            </Tooltip>
          </Stack>
          <DataTable
            columns={columns}
            rows={markets}
            getRowId={(market) => market.id}
            loading={loading}
            serverSide
            total={total ?? 0}
            page={page}
            rowsPerPage={rowsPerPage}
            rowsPerPageOptions={[20, 50, 100, 200]}
            onPageChange={(_, nextPage) => setPage(nextPage)}
            onRowsPerPageChange={(event) => {
              setRowsPerPage(Number(event.target.value));
              setPage(0);
            }}
            emptyMessage="No markets match your search or filter."
          />
        </>
      )}

      <MarketForm
        open={formOpen}
        mode={formMode}
        initialValue={editFormValue}
        submitting={submitting}
        onClose={() => setFormOpen(false)}
        onSubmit={handleSave}
      />
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete market?"
        description={`This will remove ${deleteTarget?.name || "this market"} from the local market directory.`}
        loading={deleting}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
      <Dialog
        open={Boolean(viewTarget)}
        onClose={() => setViewTarget(null)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>{viewTarget?.name}</DialogTitle>
        <DialogContent dividers>
          {viewTarget && (
            <Stack spacing={2}>
              <Stack direction="row" spacing={1} alignItems="center">
                <LocationOnOutlinedIcon color="primary" />
                <Typography>{viewTarget.state}{viewTarget.district ? `, ${viewTarget.district}` : ''}</Typography>
              </Stack>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
                <Box>
                  <Typography variant="caption" color="text.secondary">
                    State
                  </Typography>
                  <Typography fontWeight={700}>
                    {viewTarget.state}
                  </Typography>
                </Box>
                <Box>
                  <Typography variant="caption" color="text.secondary">
                    District
                  </Typography>
                  <Typography fontWeight={700}>
                    {viewTarget.district || "-"}
                  </Typography>
                </Box>
                <Box>
                  <Typography variant="caption" color="text.secondary">
                    Status
                  </Typography>
                  <Chip
                    size="small"
                    label={viewTarget.is_active ? "Active" : "Inactive"}
                    color={viewTarget.is_active ? "success" : "default"}
                  />
                </Box>
              </Stack>
            </Stack>
          )}
        </DialogContent>
      </Dialog>
      <Snackbar
        open={feedback.open}
        autoHideDuration={5000}
        onClose={() => setFeedback((current) => ({ ...current, open: false }))}
      >
        <Alert
          severity={feedback.severity}
          variant="filled"
          onClose={() =>
            setFeedback((current) => ({ ...current, open: false }))
          }
        >
          {feedback.message}
        </Alert>
      </Snackbar>
    </Stack>
  );
}

export default MarketTrends;
