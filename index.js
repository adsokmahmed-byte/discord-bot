require('dotenv').config();
const { Client, GatewayIntentBits, ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } = require('discord.js');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildMessageReactions
    ]
});

// ===== عدل دول بس =====
const TOKEN = process.env.TOKEN;
const ALLOWED_ROLE = "1499051421331357707"; // رتبة الادارة اللي بتقبل
const ROLE_TO_GIVE = "1500239730447749192"; // رتبة المطور اللي هتتدي
const FORUM_CHANNEL_ID = "1500243160285053099"; // ايدي الفورم بتاع التقديمات
// =======================

client.on('ready', () => {
    console.log(`البوت شغال: ${client.user.tag}`);
    console.log(`بيراقب فورم: ${FORUM_CHANNEL_ID}`);
});

// 1. لما حد يعمل بوست جديد في الفورم
client.on('threadCreate', async (thread) => {
    if (thread.parentId !== FORUM_CHANNEL_ID) return;
    console.log(`بوست جديد: ${thread.name}`);

    // استنى عشان الرسالة الاولى توصل
    await new Promise(resolve => setTimeout(resolve, 1500));

    try {
        const starterMessage = await thread.fetchStarterMessage();
        if (!starterMessage) {
            console.log('ملقتش الرسالة الاولى');
            return;
        }

        const embed = new EmbedBuilder()
            .setColor(0x3498db)
            .setTitle('📝 طلب تقديم جديد')
            .setDescription(`**مقدم الطلب:** ${starterMessage.author}\n**عنوان البوست:** ${thread.name}`)
            .addFields({ 
                name: 'محتوى التقديم:', 
                value: `\`\`\`${starterMessage.content.slice(0, 1000) || 'لا يوجد محتوى'}\`\`\`` 
            })
            .setThumbnail(starterMessage.author.displayAvatarURL())
            .setFooter({ text: `ID: ${starterMessage.author.id}` });

        const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                    .setCustomId(`accept_${starterMessage.author.id}`)
                    .setLabel('قبول كمطور ✅')
                    .setStyle(ButtonStyle.Success),
                new ButtonBuilder()
                    .setCustomId(`reject_${starterMessage.author.id}`)
                    .setLabel('رفض ❌')
                    .setStyle(ButtonStyle.Danger),
            );

        await thread.send({ embeds: [embed], components: [row] });
        console.log('تم ارسال الزرار');

    } catch (err) {
        console.error('ايرور في threadCreate:', err);
    }
});

// 2. لما حد يدوس على الزرار
client.on('interactionCreate', async (interaction) => {
    if (!interaction.isButton()) return;

    // مهم عشان ميطلعش THIS INTERACTION FAILED
    await interaction.deferUpdate().catch(() => {});

    // اتأكد ان اللي داس معاه رتبة الادارة
    if (!interaction.member.roles.cache.has(ALLOWED_ROLE)) {
        return interaction.followUp({ 
            content: '❌ معندكش صلاحية تقبل الناس', 
            ephemeral: true 
        });
    }

    const targetId = interaction.customId.split('_')[1];
    const action = interaction.customId.split('_')[0]; // accept او reject
    const target = await interaction.guild.members.fetch(targetId).catch(() => null);

    if (!target) {
        return interaction.followUp({ 
            content: '❌ الشخص ده خرج من السيرفر', 
            ephemeral: true 
        });
    }

    try {
        if (action === 'accept') {
            if (target.roles.cache.has(ROLE_TO_GIVE)) {
                return interaction.followUp({ 
                    content: '❌ الشخص ده واخد الرتبة قبل كده', 
                    ephemeral: true 
                });
            }

            // اديله الرتبة
            await target.roles.add(ROLE_TO_GIVE);
            
            // اقفل الثريد واركفه
            await interaction.channel.setLocked(true);
            await interaction.channel.setArchived(true);

            await interaction.editReply({
                embeds: [
                    new EmbedBuilder()
                        .setColor(0x00FF00)
                        .setTitle('تم القبول ✅')
                        .setDescription(`تم قبول ${target} كمطور بواسطة ${interaction.user}\nتم قفل وارشفة البوست`)
                ],
                components: []
            });

            // ابعتله خاص
            target.send("🎉 مبروك! تم قبولك كمطــور في BoxelDev HQ!").catch(() => {
                interaction.channel.send(`🎉 مبروك ${target} تم قبولك كمطور!`);
            });

        } else if (action === 'reject') {
            await interaction.channel.setLocked(true);
            await interaction.channel.setArchived(true);
            
            await interaction.editReply({
                embeds: [
                    new EmbedBuilder()
                        .setColor(0xFF0000)
                        .setTitle('تم الرفض ❌')
                        .setDescription(`تم رفض ${target} بواسطة ${interaction.user}\nتم قفل وارشفة البوست`)
                ],
                components: []
            });

            target.send("للأسف تم رفض طلب تقديمك في BoxelDev HQ. حظ اوفر المرة الجاية ❤️").catch(() => {});
        }

    } catch (err) {
        console.error('ايرور في اعطاء الرتبة:', err);
        await interaction.followUp({
            content: '❌ مقدرتش ادي الرتبة. اتأكد ان:\n1. رتبتي فوق رتبة المطور\n2. عندي صلاحية Manage Roles\n3. البوت مش محظور',
            ephemeral: true
        });
    }
});

client.login(TOKEN);