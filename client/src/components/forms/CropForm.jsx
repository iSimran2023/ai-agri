import { useEffect, useState } from "react";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import FormControl from "@mui/material/FormControl";
import FormControlLabel from "@mui/material/FormControlLabel";
import InputLabel from "@mui/material/InputLabel";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";

const units = ["quintal", "kg", "tonne", "bag", "crate"];
const emptyForm = {
  name: "",
  category: "",
  unit: "quintal",
  description: "",
  isActive: true,
};

function CropForm({
  open,
  mode = "create",
  initialValue,
  submitting = false,
  onClose,
  onSubmit,
}) {
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    setForm({ ...emptyForm, ...initialValue });
    setErrors({});
  }, [initialValue, open]);

  const update = (field) => (event) => {
    const value =
      field === "isActive" ? event.target.checked : event.target.value;
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: "" }));
  };

  const validate = () => {
    const nextErrors = {};
    if (!form.name.trim()) nextErrors.name = "Crop name is required";
    else if (form.name.trim().length > 100)
      nextErrors.name = "Use 100 characters or fewer";
    if (form.category.trim().length > 100)
      nextErrors.category = "Use 100 characters or fewer";
    if (!form.unit) nextErrors.unit = "Unit is required";
    if (form.description.length > 255)
      nextErrors.description = "Use 255 characters or fewer";
    setErrors(nextErrors);
    return !Object.keys(nextErrors).length;
  };

  const submit = (event) => {
    event.preventDefault();
    if (validate())
      onSubmit({
        ...form,
        name: form.name.trim(),
        category: form.category.trim(),
        description: form.description.trim(),
      });
  };

  return (
    <Dialog
      open={open}
      onClose={submitting ? undefined : onClose}
      fullWidth
      maxWidth="sm"
    >
      <DialogTitle>{mode === "edit" ? "Edit crop" : "Add crop"}</DialogTitle>
      <DialogContent dividers>
        <Stack
          component="form"
          id="crop-form"
          onSubmit={submit}
          spacing={2.25}
          sx={{ pt: 1 }}
        >
          <TextField
            label="Crop Name"
            value={form.name}
            onChange={update("name")}
            error={Boolean(errors.name)}
            helperText={errors.name}
            required
            autoFocus
            slotProps={{ htmlInput: { maxLength: 100 } }}
          />
          <TextField
            label="Category (optional)"
            value={form.category}
            onChange={update("category")}
            error={Boolean(errors.category)}
            helperText={
              errors.category ||
              "Optional. Stored as the crop variety, e.g. distinguishing Rice (Basmati) from Rice (Sona Masuri)."
            }
            slotProps={{ htmlInput: { maxLength: 100 } }}
          />
          <FormControl required error={Boolean(errors.unit)}>
            <InputLabel id="crop-unit-label">Unit</InputLabel>
            <Select
              labelId="crop-unit-label"
              label="Unit"
              value={form.unit}
              onChange={update("unit")}
            >
              {units.map((unit) => (
                <MenuItem key={unit} value={unit}>
                  {unit}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <TextField
            label="Description"
            value={form.description}
            onChange={update("description")}
            error={Boolean(errors.description)}
            helperText={
              errors.description ||
              "Saved as local UI metadata until the API supports descriptions."
            }
            multiline
            minRows={3}
            slotProps={{ htmlInput: { maxLength: 255 } }}
          />
          <FormControlLabel
            control={
              <Checkbox checked={form.isActive} onChange={update("isActive")} />
            }
            label="Active crop"
          />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ p: 2 }}>
        <Button
          onClick={onClose}
          disabled={submitting}
          sx={{ textTransform: "none" }}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          form="crop-form"
          variant="contained"
          disabled={submitting}
          sx={{ textTransform: "none" }}
        >
          {submitting ? "Saving..." : "Save crop"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default CropForm;
