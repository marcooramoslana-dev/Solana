use anchor_lang::prelude::*;

declare_id!("11111111111111111111111111111111");

const PENDIENTE: u8 = 0;
const CONFIRMADA: u8 = 1;

#[program]
pub mod reservas {
    use super::*;

    pub fn crear_negocio(ctx: Context<NuevoNegocio>, nombre: String) -> Result<()> {
        ctx.accounts.negocio.set_inner(Negocio {
            owner: ctx.accounts.owner.key(),
            nombre,
            clientes: Vec::new(),
            id_counter: 0,
        });

        msg!("Negocio creado: {}", ctx.accounts.negocio.nombre);
        Ok(())
    }

    pub fn crear_cliente(
        ctx: Context<NuevoCliente>,
        cliente_wallet: Pubkey,
        nombre: String,
    ) -> Result<()> {
        let negocio_key = ctx.accounts.negocio.key();
        let cliente_key = ctx.accounts.cliente.key();

        let negocio = &mut ctx.accounts.negocio;
        require!(negocio.clientes.len() < 20, Errores::LimiteAlcanzado);
        negocio.clientes.push(cliente_key);

        ctx.accounts.cliente.set_inner(Cliente {
            negocio: negocio_key,
            wallet: cliente_wallet,
            nombre,
            reservas: Vec::new(),
            visitas: 0,
        });

        msg!("Cliente creado: {}", ctx.accounts.cliente.nombre);
        Ok(())
    }

    pub fn crear_reserva(
        ctx: Context<NuevaReserva>,
        id_reserva: u16,
        cliente_wallet: Pubkey,
        codigo: String,
        servicio: String,
        fecha: i64,
        duracion_minutos: u16,
        precio: u32,
    ) -> Result<()> {
        require!(fecha > Clock::get()?.unix_timestamp, Errores::HorarioInvalido);
        require!(duracion_minutos > 0, Errores::DuracionInvalida);

        let negocio = &mut ctx.accounts.negocio;
        require!(id_reserva == negocio.id_counter + 1, Errores::IdInvalido);
        negocio.id_counter = id_reserva;

        let cliente_key = ctx.accounts.cliente.key();
        let reserva_key = ctx.accounts.reserva.key();
        require!(ctx.accounts.cliente.reservas.len() < 20, Errores::LimiteAlcanzado);
        ctx.accounts.cliente.reservas.push(reserva_key);

        msg!("Reserva {} creada para {}", codigo, cliente_wallet);

        ctx.accounts.reserva.set_inner(Reserva {
            cliente: cliente_key,
            id_reserva,
            codigo,
            servicio,
            fecha,
            duracion_minutos,
            precio,
            estado: PENDIENTE,
        });

        Ok(())
    }

    pub fn confirmar_reserva(
        ctx: Context<ConfirmarReserva>,
        _id_reserva: u16,
        _cliente_wallet: Pubkey,
    ) -> Result<()> {
        require!(ctx.accounts.reserva.estado == PENDIENTE, Errores::EstadoInvalido);
        ctx.accounts.reserva.estado = CONFIRMADA;

        msg!(
            "Reserva {} confirmada",
            ctx.accounts.reserva.codigo
        );
        Ok(())
    }

    pub fn cambiar_horario(
        ctx: Context<ModificarHorario>,
        _id_reserva: u16,
        _cliente_wallet: Pubkey,
        nueva_fecha: i64,
    ) -> Result<()> {
        require!(
            nueva_fecha > Clock::get()?.unix_timestamp,
            Errores::HorarioInvalido
        );

        ctx.accounts.reserva.fecha = nueva_fecha;

        msg!(
            "Reserva {} reprogramada",
            ctx.accounts.reserva.codigo
        );
        Ok(())
    }

    pub fn cancelar_reserva(
        ctx: Context<CancelarReserva>,
        _id_reserva: u16,
        _cliente_wallet: Pubkey,
    ) -> Result<()> {
        let usuario = ctx.accounts.usuario.key();
        let owner = ctx.accounts.owner.key();
        let cliente_wallet = ctx.accounts.cliente.wallet;

        require!(
            usuario == owner || usuario == cliente_wallet,
            Errores::NoAutorizado
        );
        require!(
            ctx.accounts.reserva.fecha > Clock::get()?.unix_timestamp,
            Errores::ReservaIniciada
        );

        let reserva_key = ctx.accounts.reserva.key();
        ctx.accounts
            .cliente
            .reservas
            .retain(|clave| *clave != reserva_key);

        msg!("Reserva cancelada: {}", ctx.accounts.reserva.codigo);
        Ok(())
    }
}

#[error_code]
pub enum Errores {
    #[msg("No eres el owner del negocio")]
    NoOwner,
    #[msg("No tienes permiso para cancelar esta reserva")]
    NoAutorizado,
    #[msg("La reserva ya inicio y no puede cancelarse")]
    ReservaIniciada,
    #[msg("El horario debe ser futuro")]
    HorarioInvalido,
    #[msg("La duracion debe ser mayor que cero")]
    DuracionInvalida,
    #[msg("El id de reserva no corresponde al contador")]
    IdInvalido,
    #[msg("La reserva no permite este cambio de estado")]
    EstadoInvalido,
    #[msg("Se alcanzo el limite de cuentas relacionadas")]
    LimiteAlcanzado,
}

#[account]
#[derive(InitSpace)]
pub struct Negocio {
    pub owner: Pubkey,

    #[max_len(40)]
    pub nombre: String,

    #[max_len(20)]
    pub clientes: Vec<Pubkey>,

    pub id_counter: u16,
}

#[account]
#[derive(InitSpace)]
pub struct Cliente {
    pub negocio: Pubkey,
    pub wallet: Pubkey,

    #[max_len(40)]
    pub nombre: String,

    #[max_len(20)]
    pub reservas: Vec<Pubkey>,

    pub visitas: u16,
}

#[account]
#[derive(InitSpace)]
pub struct Reserva {
    pub cliente: Pubkey,
    pub id_reserva: u16,

    #[max_len(20)]
    pub codigo: String,

    #[max_len(60)]
    pub servicio: String,

    pub fecha: i64,
    pub duracion_minutos: u16,
    pub precio: u32,
    pub estado: u8,
}

#[derive(Accounts)]
#[instruction(nombre: String)]
pub struct NuevoNegocio<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,

    #[account(
        init,
        payer = owner,
        space = Negocio::INIT_SPACE + 8,
        seeds = [b"negocio", nombre.as_bytes(), owner.key().as_ref()],
        bump
    )]
    pub negocio: Account<'info, Negocio>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(cliente_wallet: Pubkey, nombre: String)]
pub struct NuevoCliente<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,

    #[account(mut, has_one = owner @ Errores::NoOwner)]
    pub negocio: Account<'info, Negocio>,

    #[account(
        init,
        payer = owner,
        space = Cliente::INIT_SPACE + 8,
        seeds = [b"cliente", negocio.key().as_ref(), cliente_wallet.as_ref()],
        bump
    )]
    pub cliente: Account<'info, Cliente>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(id_reserva: u16, cliente_wallet: Pubkey)]
pub struct NuevaReserva<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,

    #[account(mut, has_one = owner @ Errores::NoOwner)]
    pub negocio: Account<'info, Negocio>,

    #[account(
        mut,
        seeds = [b"cliente", negocio.key().as_ref(), cliente_wallet.as_ref()],
        bump
    )]
    pub cliente: Account<'info, Cliente>,

    #[account(
        init,
        payer = owner,
        space = Reserva::INIT_SPACE + 8,
        seeds = [b"reserva", cliente.key().as_ref(), id_reserva.to_le_bytes().as_ref()],
        bump
    )]
    pub reserva: Account<'info, Reserva>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(id_reserva: u16, cliente_wallet: Pubkey)]
pub struct ConfirmarReserva<'info> {
    pub owner: Signer<'info>,

    #[account(has_one = owner @ Errores::NoOwner)]
    pub negocio: Account<'info, Negocio>,

    #[account(
        seeds = [b"cliente", negocio.key().as_ref(), cliente_wallet.as_ref()],
        bump
    )]
    pub cliente: Account<'info, Cliente>,

    #[account(
        mut,
        seeds = [b"reserva", cliente.key().as_ref(), id_reserva.to_le_bytes().as_ref()],
        bump
    )]
    pub reserva: Account<'info, Reserva>,
}

#[derive(Accounts)]
#[instruction(id_reserva: u16, cliente_wallet: Pubkey)]
pub struct ModificarHorario<'info> {
    pub owner: Signer<'info>,

    #[account(has_one = owner @ Errores::NoOwner)]
    pub negocio: Account<'info, Negocio>,

    #[account(
        seeds = [b"cliente", negocio.key().as_ref(), cliente_wallet.as_ref()],
        bump
    )]
    pub cliente: Account<'info, Cliente>,

    #[account(
        mut,
        seeds = [b"reserva", cliente.key().as_ref(), id_reserva.to_le_bytes().as_ref()],
        bump
    )]
    pub reserva: Account<'info, Reserva>,
}

#[derive(Accounts)]
#[instruction(id_reserva: u16, cliente_wallet: Pubkey)]
pub struct CancelarReserva<'info> {
    pub usuario: Signer<'info>,

    #[account(mut)]
    pub owner: AccountInfo<'info>,

    #[account(has_one = owner @ Errores::NoOwner)]
    pub negocio: Account<'info, Negocio>,

    #[account(
        mut,
        seeds = [b"cliente", negocio.key().as_ref(), cliente_wallet.as_ref()],
        bump
    )]
    pub cliente: Account<'info, Cliente>,

    #[account(
        mut,
        close = owner,
        seeds = [b"reserva", cliente.key().as_ref(), id_reserva.to_le_bytes().as_ref()],
        bump
    )]
    pub reserva: Account<'info, Reserva>,
}
