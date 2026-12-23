const Department = require('../models/Department');
const { AppError } = require('../utils/errors');

function slugify(text) {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function listDepartments(req, res, next) {
  try {
    const includeInactive = req.query.includeInactive === 'true';
    const filter = includeInactive ? {} : { isActive: true };
    const departments = await Department.find(filter).sort({ name: 1 });
    res.json({ success: true, departments });
  } catch (err) {
    next(err);
  }
}

async function createDepartment(req, res, next) {
  try {
    const { name, description, icon } = req.body;
    const slug = slugify(name);

    const exists = await Department.findOne({ $or: [{ name }, { slug }] });
    if (exists) {
      return next(new AppError('Department already exists', 409));
    }

    const department = await Department.create({ name, slug, description, icon });
    res.status(201).json({ success: true, department });
  } catch (err) {
    next(err);
  }
}

async function updateDepartment(req, res, next) {
  try {
    const { id } = req.params;
    const updates = { ...req.body };
    if (updates.name) {
      updates.slug = slugify(updates.name);
    }

    const department = await Department.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true,
    });

    if (!department) {
      return next(new AppError('Department not found', 404));
    }

    res.json({ success: true, department });
  } catch (err) {
    next(err);
  }
}

async function deleteDepartment(req, res, next) {
  try {
    const { id } = req.params;
    const department = await Department.findByIdAndUpdate(
      id,
      { isActive: false },
      { new: true }
    );

    if (!department) {
      return next(new AppError('Department not found', 404));
    }

    res.json({ success: true, department });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listDepartments,
  createDepartment,
  updateDepartment,
  deleteDepartment,
};

