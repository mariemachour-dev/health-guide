const { Op } = require('sequelize');
const appointmentRepository = require('../repositories/appointmentRepository');
const userRepository = require('../repositories/userRepository');
const { sequelize } = require('../config/db');

class AppointmentService {
  async getUpcomingAppointments(userId) {
    return await appointmentRepository.findUpcomingByPatient(userId);
  }

  async getDoctorAppointments(doctorId, options = {}) {
    return await appointmentRepository.findByDoctor(doctorId, options);
  }

  async getTodayAppointments(doctorId) {
    return await appointmentRepository.findTodayByDoctor(doctorId);
  }

  async getPatientAppointments(patientId, options = {}) {
    return await appointmentRepository.findByPatient(patientId, options);
  }

  async createAppointment(patientId, data) {
    const doctor = await userRepository.findDoctorById(data.doctorId);
    if (!doctor) {
      throw new Error('Doctor not found');
    }

    const appointment = await appointmentRepository.create({
      userId: patientId,
      doctorId: data.doctorId,
      doctorName: doctor.name,
      specialty: doctor.specialty,
      date: data.date,
      time: data.time,
      endTime: data.endTime,
      location: data.location || 'Clinic',
      notes: data.notes,
      reason: data.reason,
      status: 'upcoming'
    });

    return appointment;
  }

  async confirmAppointment(appointmentId, doctorId) {
    const appointment = await appointmentRepository.findById(appointmentId);
    if (!appointment) {
      throw new Error('Appointment not found');
    }
    if (appointment.doctorId !== doctorId) {
      throw new Error('Not authorized to confirm this appointment');
    }

    const updated = await appointmentRepository.update(appointmentId, {
      status: 'confirmed',
      confirmedAt: new Date()
    });

    return updated;
  }

  async completeAppointment(appointmentId, doctorId) {
    const appointment = await appointmentRepository.findById(appointmentId);
    if (!appointment) {
      throw new Error('Appointment not found');
    }
    if (appointment.doctorId !== doctorId) {
      throw new Error('Not authorized to complete this appointment');
    }
    if (!['confirmed', 'upcoming'].includes(appointment.status)) {
      throw new Error('Can only complete confirmed or upcoming appointments');
    }

    const updated = await appointmentRepository.update(appointmentId, {
      status: 'completed'
    });

    await userRepository.update(doctorId, {
      completedPatients: sequelize.literal('completedPatients + 1')
    });

    return updated;
  }

  async cancelAppointment(appointmentId, userId, data, isDoctor = false) {
    const appointment = await appointmentRepository.findById(appointmentId);
    if (!appointment) {
      throw new Error('Appointment not found');
    }

    const isAuthorized = isDoctor 
      ? appointment.doctorId === userId 
      : appointment.userId === userId;
    
    if (!isAuthorized) {
      throw new Error('Not authorized to cancel this appointment');
    }

    const updateData = {
      status: 'cancelled',
      cancelledAt: new Date(),
      cancelledBy: userId,
      cancelReason: data.cancelReason || (isDoctor ? 'Cancelled by doctor' : 'Cancelled by patient')
    };

    return await appointmentRepository.update(appointmentId, updateData);
  }

  async rescheduleAppointment(appointmentId, doctorId, data) {
    const appointment = await appointmentRepository.findById(appointmentId);
    if (!appointment) {
      throw new Error('Appointment not found');
    }
    if (appointment.doctorId !== doctorId) {
      throw new Error('Not authorized to reschedule this appointment');
    }

    const updateData = {
      date: data.date,
      time: data.time,
      endTime: data.endTime,
      notes: (appointment.notes || '') + `\n[Rescheduled: ${new Date().toISOString()}] Reason: ${data.reason || 'No reason provided'}`
    };

    return await appointmentRepository.update(appointmentId, updateData);
  }

  async getAppointmentById(appointmentId, userId) {
    const appointment = await appointmentRepository.findById(appointmentId);
    if (!appointment) {
      throw new Error('Appointment not found');
    }
    if (appointment.userId !== userId && appointment.doctorId !== userId) {
      throw new Error('Not authorized to view this appointment');
    }
    return appointment;
  }

  async getDoctorStats(doctorId) {
    const today = new Date().toISOString().split('T')[0];
    const upcoming = await appointmentRepository.countByDoctor(doctorId, 'upcoming');
    const confirmed = await appointmentRepository.countByDoctor(doctorId, 'confirmed');
    const completed = await appointmentRepository.countByDoctor(doctorId, 'completed');
    const todayAppointments = await appointmentRepository.findTodayByDoctor(doctorId);

    return {
      upcoming: upcoming + confirmed,
      completed,
      today: todayAppointments.length,
      todayAppointments
    };
  }
}

module.exports = new AppointmentService();