import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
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
import ForestOutlinedIcon from "@mui/icons-material/ForestOutlined";
import RefreshIcon from "@mui/icons-material/Refresh";
import SearchIcon from "@mui/icons-material/Search";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import DataTable from "../../components/common/DataTable";
import ErrorState from "../../components/common/ErrorState";
import EmptyState from "../../components/common/EmptyState";
import CropForm from "../../components/forms/CropForm";
import authService from "../../services/authService";
import cropMetadataService from "../../services/cropMetadataService";
import cropsService from "../../services/cropsService";

const getValue = (row, snake, camel = snake) => row?.[camel] ?? row?.[snake];
const cropLabel = (crop) =>
  crop?.variety ? `${crop.name} (${crop.variety})` : crop?.name || "-";
const formatDate = (value) =>
  value
    ? new Intl.DateTimeFormat("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }).format(new Date(value))
    : "-";

function Crops() {
  const isAdmin = authService.getSession()?.user?.role === "admin";
  const [searchParams, setSearchParams] = useSearchParams();
  const [crops, setCrops] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogMode, setDialogMode] = useState("create");
  const [selectedCrop, setSelectedCrop] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [total, setTotal] = useState(null);
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [feedback, setFeedback] = useState({
    open: false,
    severity: "success",
    message: "",
  });

  const loadCrops = async (showRefresh = false) => {
    setError("");
    // Full-table spinner only on first load; later fetches keep the table up.
    if (showRefresh || total !== null) setRefreshing(true);
    else setLoading(true);
    try {
      const result = await cropsService.list({
        page: page + 1,
        limit: rowsPerPage,
        search: debouncedSearch || undefined,
        status: status === "all" ? undefined : status,
      });
      if (!result.items?.length && page > 0) return setPage(page - 1); // emptied the last page
      setCrops(result.items || []);
      setTotal(result.total ?? 0);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          "Unable to load crops.",
      );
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
    loadCrops();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, rowsPerPage, debouncedSearch, status]);

  // ?edit=<id> deep link: the crop may not be on the current page, so fetch it.
  useEffect(() => {
    const editId = searchParams.get("edit");
    if (!editId) return;
    setSearchParams({}, { replace: true });
    cropsService.get(editId).then((crop) => {
      setSelectedCrop(crop);
      setDialogMode("edit");
      setDialogOpen(true);
    }).catch(() => {});
  }, [searchParams, setSearchParams]);

  const openCreate = () => {
    setSelectedCrop(null);
    setDialogMode("create");
    setDialogOpen(true);
  };

  const openEdit = (crop) => {
    setSelectedCrop(crop);
    setDialogMode("edit");
    setDialogOpen(true);
  };

  const handleSave = async (form) => {
    setSubmitting(true);
    try {
      const payload = {
        name: form.name,
        variety: form.category || null,
        unit: form.unit,
      };
      let savedCrop;
      if (dialogMode === "edit") {
        savedCrop = await cropsService.update(selectedCrop.id, {
          ...payload,
          isActive: form.isActive,
        });
      } else {
        savedCrop = await cropsService.create(payload);
        if (!form.isActive)
          savedCrop = await cropsService.update(savedCrop.id, {
            isActive: false,
          });
      }
      cropMetadataService.save(savedCrop.id, { description: form.description });
      setDialogOpen(false);
      await loadCrops(true);
      setFeedback({
        open: true,
        severity: "success",
        message:
          dialogMode === "edit"
            ? "Crop updated successfully."
            : "Crop added successfully.",
      });
    } catch (requestError) {
      setFeedback({
        open: true,
        severity: "error",
        message:
          requestError.response?.data?.message ||
          requestError.message ||
          "Unable to save crop.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await cropsService.remove(deleteTarget.id);
      cropMetadataService.remove(deleteTarget.id);
      setDeleteTarget(null);
      await loadCrops(true);
      setFeedback({
        open: true,
        severity: "success",
        message: "Crop deleted successfully.",
      });
    } catch (requestError) {
      setFeedback({
        open: true,
        severity: "error",
        message:
          requestError.response?.data?.message ||
          requestError.message ||
          "Unable to delete crop.",
      });
    } finally {
      setDeleting(false);
    }
  };

  const initialValue = selectedCrop
    ? {
        name: selectedCrop.name || "",
        category: selectedCrop.variety || "",
        unit: selectedCrop.unit || "quintal",
        description: cropMetadataService.get(selectedCrop.id).description || "",
        isActive: Boolean(getValue(selectedCrop, "is_active", "isActive")),
      }
    : undefined;

  const columns = [
    { key: "sno", label: "S.No", render: (_, rowNumber) => rowNumber },
    {
      key: "name",
      label: "Crop Name",
      render: (crop) => (
        <Typography fontWeight={700}>{cropLabel(crop)}</Typography>
      ),
    },
    {
      key: "category",
      label: "Category",
      render: (crop) => crop.variety || "-",
    },
    { key: "unit", label: "Unit", render: (crop) => crop.unit || "-" },
    {
      key: "status",
      label: "Status",
      render: (crop) => {
        const active = Boolean(getValue(crop, "is_active", "isActive"));
        return (
          <Chip
            size="small"
            label={active ? "Active" : "Inactive"}
            color={active ? "success" : "default"}
            variant="outlined"
          />
        );
      },
    },
    {
      key: "created_at",
      label: "Created Date",
      render: (crop) => formatDate(getValue(crop, "created_at", "createdAt")),
    },
    {
      key: "actions",
      label: "Actions",
      render: (crop) => (
        <Stack direction="row" spacing={0.5}>
          <Tooltip title="View">
            <IconButton
              component={Link}
              to={`/crops/${crop.id}`}
              aria-label={`View ${crop.name}`}
              size="small"
            >
              <VisibilityOutlinedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          {isAdmin && (
            <Tooltip title="Edit">
              <IconButton
                onClick={() => openEdit(crop)}
                aria-label={`Edit ${crop.name}`}
                size="small"
              >
                <EditOutlinedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
          {isAdmin && (
            <Tooltip title="Delete">
              <IconButton
                onClick={() => setDeleteTarget(crop)}
                aria-label={`Delete ${crop.name}`}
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
            Master data
          </Typography>
          <Typography
            variant="h3"
            sx={{
              fontWeight: 700,
              color: "#173f35",
              fontSize: { xs: "2rem", md: "2.65rem" },
            }}
          >
            Crop Management
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 0.75 }}>
            Manage agricultural commodities used for market price analysis and
            forecasting.
          </Typography>
        </Box>
        {isAdmin && (
          <Button
            onClick={openCreate}
            variant="contained"
            startIcon={<AddIcon />}
            sx={{ textTransform: "none", fontWeight: 700, borderRadius: 2 }}
          >
            Add Crop
          </Button>
        )}
      </Box>

      {error ? (
        <ErrorState message={error} onRetry={() => loadCrops()} />
      ) : !loading && total === 0 && !debouncedSearch && status === "all" ? (
        <EmptyState
          icon={ForestOutlinedIcon}
          title="No crops added yet"
          description={
            isAdmin
              ? "Add your first commodity to start building the market data catalogue."
              : "No crops have been added yet. Check back once an administrator adds one."
          }
          action={
            isAdmin && (
              <Button
                onClick={openCreate}
                variant="contained"
                startIcon={<AddIcon />}
                sx={{ textTransform: "none" }}
              >
                Add Crop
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
              label="Search crops"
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
              <InputLabel id="crop-status-label">Filter</InputLabel>
              <Select
                labelId="crop-status-label"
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
            <Tooltip title="Refresh crops">
              <span>
                <IconButton
                  onClick={() => loadCrops(true)}
                  disabled={refreshing}
                  aria-label="Refresh crops"
                >
                  {refreshing ? (
                    <RefreshIcon className="spin" />
                  ) : (
                    <RefreshIcon />
                  )}
                </IconButton>
              </span>
            </Tooltip>
          </Stack>
          <DataTable
            columns={columns}
            rows={crops}
            getRowId={(crop) => crop.id}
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
            emptyMessage="No crops match your search or filter."
          />
        </>
      )}

      <CropForm
        open={dialogOpen}
        mode={dialogMode}
        initialValue={initialValue}
        submitting={submitting}
        onClose={() => setDialogOpen(false)}
        onSubmit={handleSave}
      />
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete crop?"
        description={`This will remove ${deleteTarget?.name || "this crop"} from the active catalogue. Existing historical price records remain preserved.`}
        loading={deleting}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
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

export default Crops;
